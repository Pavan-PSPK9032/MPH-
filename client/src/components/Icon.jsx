import {
  Activity, ArrowRight, Baby, BookOpen, Calendar, Check, CheckCircle2, ChevronDown,
  ChevronLeft, ChevronRight, Church, Clock, Copy, Cross, Download, Edit, Eye, EyeOff,
  Facebook, FileText, Gift, HandHeart, Heart, Home, Image as ImageIcon, Instagram, LayoutDashboard,
  LogOut, Mail, MapPin, Menu, Megaphone, MessageCircle, MessageSquare, MoreHorizontal, Music, Palette,
  Phone, Play, Plus, Search, Send, Settings, Share2, Shuffle, Smile, Sparkles, Star,
  Trash2, Upload, Users, Video, Volume2, X, Youtube, Sun, Moon, Bell, GripVertical, Filter,
  ExternalLink, RotateCcw, Lock, Unlock, User, BarChart3, Layers, Quote, Globe, CalendarDays,
  Bookmark, Printer, Save, Move, AlignLeft, AlignCenter, AlignRight, Plug,
  Undo2, Redo2, Type, Square
} from 'lucide-react';

const icons = {
  Activity, ArrowRight, Baby, BookOpen, Calendar, CalendarDays, Check, CheckCircle2,
  ChevronDown, ChevronLeft, ChevronRight, Church, Clock, Copy, Cross, Download, Edit, Eye,
  EyeOff, Facebook, FileText, Gift, HandHeart, Heart, Home, ImageIcon, Image: ImageIcon, Instagram,
  LayoutDashboard, LogOut, Mail, MapPin, Menu, Megaphone, MessageCircle, MessageSquare, MoreHorizontal,
  Music, Palette, Phone, Play, Plus, Search, Send, Settings, Share2, Shuffle, Smile,
  Sparkles, Star, Trash2, Upload, Users, Video, Volume2, X, Youtube, Sun, Moon, Bell,
  GripVertical, Filter, ExternalLink, RotateCcw, Lock, Unlock, User, BarChart3, Layers, Quote, Globe,
  Bookmark, Printer, Save, Move, AlignLeft, AlignCenter, AlignRight, Plug,
  Undo2, Redo2, Type, Square
};

export default function Icon({ name, size = 20, className = '', strokeWidth = 1.8, ...rest }) {
  const Component = icons[name] || icons.Sparkles;
  return <Component size={size} className={className} strokeWidth={strokeWidth} {...rest} />;
}
