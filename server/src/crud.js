import { RESOURCE_MODELS } from './models/index.js';
import { parseQuery, slugify, uniqueSlug, logActivity } from './utils.js';
import { protect, role, asyncHandler } from './middleware.js';

const SLUG_MODELS = new Set(['events', 'sermons', 'ministries', 'albums', 'pages']);
const SEARCH_FIELDS = ['title', 'name', 'description', 'body', 'request', 'subject', 'message', 'text', 'reference', 'speaker', 'category', 'email', 'slug'];

function applyFilters(resource, query) {
  const allowed = ['category', 'album', 'event', 'type', 'status', 'role', 'day', 'series', 'reading', 'daily', 'archived', 'published', 'visible', 'featured'];
  const filter = {};
  for (const key of allowed) {
    const raw = query[key];
    if (raw === undefined || raw === '') continue;
    // Express can hand back arrays/objects for repeated or nested query params.
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (typeof value !== 'string') continue;
    filter[key] = ['true', 'false'].includes(value) ? value === 'true' : value;
  }
  if (query.upcoming === 'true') filter.startDate = { $gte: new Date() };
  if (query.past === 'true') filter.startDate = { $lt: new Date() };
  if (resource === 'events' && query.upcoming !== 'true' && query.past !== 'true') {
    // default admin list: newest first; no implicit date filter
  }
  return filter;
}

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function searchClause(resource, search) {
  if (!search) return {};
  search = escapeRegex(search);
  const fields = SEARCH_FIELDS.filter((f) => {
    if (resource === 'verses') return ['text', 'reference', 'category'].includes(f);
    return true;
  });
  return { $or: fields.map((f) => ({ [f]: { $regex: search, $options: 'i' } })) };
}

async function preparePayload(resource, payload, Model, id) {
  const data = { ...payload };
  delete data._id; delete data.__v; delete data.createdAt; delete data.updatedAt;
  if (SLUG_MODELS.has(resource)) {
    const base = data.slug || data.title || data.name;
    if (base) data.slug = await uniqueSlug(Model, base, id);
    else delete data.slug;
  }
  if (resource === 'sections' && !data.key) data.key = `section-${slugify(data.title || data.type)}-${Date.now().toString(36)}`;
  if (resource === 'gallery' && data.album === '') delete data.album;
  return data;
}

export function adminCrud(router) {
  for (const [resource, Model] of Object.entries(RESOURCE_MODELS)) {
    router.get(`/admin/${resource}`, protect, asyncHandler(async (req, res) => {
      const { page, limit, sort, search } = parseQuery(req.query);
      const filter = { ...applyFilters(resource, req.query), ...searchClause(resource, search) };
      const query = Model.find(filter);
      if (resource === 'gallery') query.populate('album', 'title');
      const total = await Model.countDocuments(filter);
      const docs = await query.sort(sort).skip((page - 1) * limit).limit(limit).lean();
      res.json({ data: docs, total, page, pages: Math.ceil(total / limit) || 1 });
    }));

    router.get(`/admin/${resource}/:id`, protect, asyncHandler(async (req, res) => {
      const query = Model.findById(req.params.id);
      if (resource === 'gallery') query.populate('album', 'title');
      const doc = await query.lean();
      if (!doc) return res.status(404).json({ message: 'Record not found' });
      res.json(doc);
    }));

    router.post(`/admin/${resource}`, protect, role('admin', 'editor'), asyncHandler(async (req, res) => {
      const data = await preparePayload(resource, req.body, Model);
      const doc = await Model.create(data);
      await logActivity('created', resource, doc._id, `Created ${resource}`, req.user._id);
      res.status(201).json(doc);
    }));

    router.patch(`/admin/${resource}/:id`, protect, role('admin', 'editor'), asyncHandler(async (req, res) => {
      const data = await preparePayload(resource, req.body, Model, req.params.id);
      const doc = await Model.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true }).lean();
      if (!doc) return res.status(404).json({ message: 'Record not found' });
      await logActivity('updated', resource, doc._id, `Updated ${resource}`, req.user._id);
      res.json(doc);
    }));

    router.delete(`/admin/${resource}/:id`, protect, role('admin', 'editor'), asyncHandler(async (req, res) => {
      const doc = await Model.findByIdAndDelete(req.params.id);
      if (!doc) return res.status(404).json({ message: 'Record not found' });
      await logActivity('deleted', resource, doc._id, `Deleted ${resource}`, req.user._id);
      res.json({ success: true });
    }));
  }
}

const PUBLIC_RESOURCES = [
  'events', 'announcements', 'sermons', 'ministries', 'albums', 'gallery',
  'services', 'verses', 'pastors', 'testimonials', 'pages', 'sections'
];

export function publicCrud(router) {
  for (const resource of PUBLIC_RESOURCES) {
    const Model = RESOURCE_MODELS[resource];
    router.get(`/public/${resource}`, asyncHandler(async (req, res) => {
      const { page, limit, sort, search } = parseQuery(req.query);
      const filter = {
        ...applyFilters(resource, req.query),
        ...searchClause(resource, search),
        ...(resource === 'sections' ? { visible: true } : resource === 'verses' ? { active: true } : { published: true })
      };
      const query = Model.find(filter);
      if (resource === 'gallery') query.populate('album', 'title cover');
      const total = await Model.countDocuments(filter);
      const docs = await query.sort(req.query.sortOverride || sort).skip((page - 1) * limit).limit(limit).lean();
      res.json({ data: docs, total, page, pages: Math.ceil(total / limit) || 1 });
    }));

    router.get(`/public/${resource}/:id`, asyncHandler(async (req, res) => {
      const filter = resource === 'sections' ? { visible: true } : resource === 'verses' ? { active: true } : { published: true };
      const doc = await Model.findOne({ _id: req.params.id, ...filter }).lean();
      if (!doc) return res.status(404).json({ message: 'Not found' });
      res.json(doc);
    }));
  }
}
