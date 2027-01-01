import React from 'react';
import {
  ArrowLeft, ArrowUpRight, Award, Bell, BookOpen, Box, Calendar, CalendarCheck2, CalendarClock, CalendarDays, CalendarOff, CalendarRange, CalendarSync, Camera, ChartColumn, Check, ChevronDown, ChevronLeft, ChevronRight, Circle, CircleCheck, CircleX,
  ClipboardPaste, Clock, Download, Ellipsis, Eye, EyeOff, FileText, Flame, FlaskConical, FolderOpen, Globe, GraduationCap, Hourglass, House, Image, Layers, LayoutGrid, ListChecks,
  Lock, LogIn, LogOut, Mail, MapPin, MessageCircle, Minus, Moon, Orbit, Palette, Paperclip, Pause, Pencil, Pin, Play, Plus, Repeat, RotateCcw, ScanLine, School,
  Search, Settings, ShieldCheck, SquareKanban, Sun, Target, Timer, Trash2, TrendingUp, TriangleAlert, Upload, User, WifiOff, X, Archive, Zap,
} from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeProvider';

const ICONS = {
  award: Award, bell: Bell, 'book-open': BookOpen, calendar: Calendar, 'calendar-clock': CalendarClock, 'calendar-days': CalendarDays,
  camera: Camera, 'chart-column': ChartColumn, circle: Circle, check: Check, 'chevron-down': ChevronDown, 'chevron-left': ChevronLeft, 'chevron-right': ChevronRight,
  'circle-check': CircleCheck, 'circle-x': CircleX, 'clipboard-paste': ClipboardPaste, clock: Clock, eye: Eye, 'eye-off': EyeOff,
  'file-text': FileText, flame: Flame, globe: Globe, 'graduation-cap': GraduationCap, hourglass: Hourglass, house: House, image: Image,
  layers: Layers, 'list-checks': ListChecks, lock: Lock, 'log-in': LogIn, 'log-out': LogOut, mail: Mail,
  'message-circle': MessageCircle, palette: Palette, paperclip: Paperclip, pause: Pause, pencil: Pencil, pin: Pin, play: Play, plus: Plus,
  repeat: Repeat, 'rotate-ccw': RotateCcw, 'scan-line': ScanLine, school: School, search: Search, settings: Settings,
  'shield-check': ShieldCheck, 'square-kanban': SquareKanban, target: Target, timer: Timer, 'trash-2': Trash2, 'trending-up': TrendingUp,
  'triangle-alert': TriangleAlert, user: User, 'wifi-off': WifiOff, x: X, archive: Archive,
  box: Box, ellipsis: Ellipsis, 'calendar-off': CalendarOff, 'calendar-sync': CalendarSync, download: Download,
  'arrow-left': ArrowLeft, 'arrow-up-right': ArrowUpRight, 'calendar-check': CalendarCheck2, 'calendar-range': CalendarRange, 'flask-conical': FlaskConical,
  'folder-open': FolderOpen, 'layout-grid': LayoutGrid, 'map-pin': MapPin, minus: Minus, orbit: Orbit, sun: Sun, zap: Zap, moon: Moon, upload: Upload,
};

export default function Icon({ name, size = 20, c = 'ink' }) {
  const t = useTheme();
  const Glyph = ICONS[name];
  return Glyph ? <Glyph size={size} color={t.c[c] || c} strokeWidth={1.75} style={{ position: 'relative' }} /> : null;
}
