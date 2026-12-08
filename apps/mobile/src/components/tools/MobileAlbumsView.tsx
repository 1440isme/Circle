import { MobileSearchInput } from '../common/MobileSearchInput';
import {
  createFailedUploadBatch,
  retryTargetAlbumId,
  shouldShowRetryBar,
  type FailedUploadBatch,
} from './album-upload-batch';
import { MobileLoadingIndicator } from '../common/MobileLoadingIndicator';
import { MobilePillGroup, MobilePillSegment } from '../common/MobilePill';
import { useQueryClient } from '@tanstack/react-query';
import { evictMediaHubAfterAccessError, findMediaHubPreview, isMediaHubAccessError, isMediaHubDateWithinRange, loadVisibleMediaHubPages, mediaHubDateBounds, mediaHubExtension, mediaHubKind, type MediaHubFileType, locales, getUiExt } from '@circle/shared';
import { MomentVideoPlayer } from '../moment/MomentVideoPlayer';
import { MobileMediaPreview, mobilePreviewActionStyle } from '../ui/MobileMediaPreview';
import { MobilePreviewSave, savePreviewFile, savePreviewPhotos } from '../ui/MobilePreviewAttachment';
import { Avatar } from '../ui/Avatar';
import { SvgUri } from 'react-native-svg';
import React, { useDeferredValue, useState, useEffect, useMemo, useRef } from 'react';
import { webUserRadius } from '../ui/control-styles';
import {
  View,
  Animated,
  PanResponder,
  Image,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Modal,
  FlatList,
  useWindowDimensions,
  KeyboardAvoidingView,
  Platform,
  Linking,
  Alert,
  Pressable,
} from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { CIRCLE_KEYS, useCircleMembersQuery, useMediaHubQuery, useRecallCircleMessage } from '../../hooks/use-circle-queries';
import { hiddenMessagesStorageKey, useLocallyHiddenItems } from '../../hooks/use-locally-hidden-items';
import { useAuthStore } from '../../stores/auth.store';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import {
  FolderOpen,
  Plus,
  Trash2,
  X,
  Calendar,
  Image as ImageIcon,
  Play,
  Check,
  Link2,
  FileText,
  Globe,
  Copy,
  EyeOff,
  MessageSquare,
  Download,
  Search,
  Filter,
  Pencil,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  CheckSquare,
  MoreVertical,
  ScanSearch,
  User,
} from 'lucide-react-native';
import {
  getAlbumsApi,
  getAlbumDetailApi,
  createAlbumApi,
  updateAlbumApi,
  deleteAlbumApi,
  addPhotosApi,
  deletePhotoApi,
} from '../../services/circle-tools.service';
import { uploadMobileMedia } from '../../services/storage-upload.service';
import { buildImageKitThumbnailUrl } from '../../services/api';
import { SharedAlbumEntity, PhotoEntity, MediaHubPage, MediaHubLinkItem, MediaHubMediaItem, MediaHubFileItem } from '@circle/types';
import { CircleColors } from '../../constants/theme';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { MobileActionChoiceModal } from '../ui/MobileActionChoiceModal';
import { MobileUtilityHeader, MobileUtilityIconButton } from '../common/MobileUtilityHeader';
import { MobileUtilitySheetModal } from '../common/MobileUtilitySheetModal';
import { copyTextSafe } from '../../utils/clipboard';

import { MOBILE_PALETTE } from '../../constants/theme';

function formatUploadDate(timestamp: string | null | undefined, locale: string) {
  if (!timestamp) return null;
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(date);
}

function MediaUploaderAvatar({ name, uri, inline = false }: { name: string; uri?: string | null; inline?: boolean }) {
  const colors = useThemeStore((state) => state.colors);
  const size = inline ? 26 : 18;
  return (
    <Avatar
      name={name}
      src={uri}
      size={size}
      style={[
        !inline && previewStyles.gridAvatar,
        { borderWidth: 1, borderColor: colors.surface },
      ]}
    />
  );
}

function fileExtensionColor(extension: string, colors: typeof CircleColors.light) {
  if (extension === 'PDF') return colors.danger;
  if (['DOC', 'DOCX', 'TXT', 'MD'].includes(extension)) return colors.info;
  if (['XLS', 'XLSX', 'CSV'].includes(extension)) return colors.success;
  if (['PPT', 'PPTX', 'ZIP', 'RAR', '7Z', 'TAR', 'GZ'].includes(extension)) return colors.warning;
  return colors.primary;
}

type HubListItem = MediaHubLinkItem | MediaHubFileItem;

const HUB_MENU_ROW_HEIGHT = 48;
const HUB_MENU_PADDING = 6;

type HubMenuAnchor = {
  top: number;
  bottom: number;
  right: number;
  viewportWidth: number;
  viewportHeight: number;
};

function HubRowMenuButton({
  expanded,
  onOpen,
  style,
}: {
  expanded: boolean;
  onOpen: (anchor: React.ElementRef<typeof View>) => void;
  style: React.ComponentProps<typeof TouchableOpacity>['style'];
}) {
  const anchorRef = useRef<React.ElementRef<typeof View>>(null);
  const t = useLanguageStore((state) => state.t);
  const colors = useThemeStore((state) => state.colors);

  return (
    <View ref={anchorRef} collapsable={false}>
      <TouchableOpacity
        style={style}
        accessibilityRole="button"
        accessibilityLabel={t.collab.moreOptions}
        accessibilityState={{ expanded }}
        onPress={() => { if (anchorRef.current) onOpen(anchorRef.current); }}
      >
        <MoreVertical size={18} color={colors.subtle} />
      </TouchableOpacity>
    </View>
  );
}

const previewStyles = StyleSheet.create({
  gridAvatar: { position: 'absolute', top: 5, left: 5 },
  photoViewport: { flex: 1, width: '100%' },
  senderRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  senderText: { flex: 1, minWidth: 0, gap: 3 },
  photoPager: { alignSelf: 'stretch' },
  photoPage: { flex: 1, justifyContent: 'center' },
  photoImage: { width: '100%', height: '100%' },
  photoCaption: { color: CircleColors.dark.text, fontSize: 12, fontWeight: '500' },

});

type PreviewPhoto = PhotoEntity | MediaHubMediaItem;

function PreviewSender({ name, avatar, date }: { name: string; avatar?: string | null; date?: string | null }) {
  return (
    <View style={previewStyles.senderRow}>
      <MediaUploaderAvatar name={name} uri={avatar} inline />
      <View style={previewStyles.senderText}>
        <Text numberOfLines={1} style={previewStyles.photoCaption}>{name}</Text>
        {date && <Text numberOfLines={1} style={previewStyles.photoCaption}>{date}</Text>}
      </View>
    </View>
  );
}

type HubMenuAction = {
  label: string;
  icon: typeof Copy;
  run: () => void;
  destructive?: boolean;
};

function HubActionMenu({ actions, anchor, onClose }: {
  actions: HubMenuAction[];
  anchor: HubMenuAnchor;
  onClose: () => void;
}) {
  const t = useLanguageStore((state) => state.t);
  const colors = useThemeStore((state) => state.colors);
  const edge = 8;
  const gap = 4;
  const menuWidth = Math.min(236, anchor.viewportWidth - edge * 2);
  const menuHeight = actions.length * HUB_MENU_ROW_HEIGHT + HUB_MENU_PADDING * 2 + 2;
  const below = anchor.viewportHeight - edge - anchor.bottom - gap;
  const above = anchor.top - gap - edge;
  const opensBelow = menuHeight <= below || below >= above;
  const availableHeight = Math.max(0, opensBelow ? below : above);
  const left = Math.min(anchor.viewportWidth - menuWidth - edge, Math.max(edge, anchor.right - menuWidth));
  const position = opensBelow ? { top: anchor.bottom + gap } : { bottom: anchor.viewportHeight - anchor.top + gap };

  return (
    <View style={hubActionStyles.overlay} accessibilityViewIsModal>
      <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel={t.common.close} onPress={onClose} />
      <ScrollView
        style={[hubActionStyles.menu, position, {
          left, width: menuWidth, height: Math.min(menuHeight, availableHeight),
          backgroundColor: colors.elevated, borderColor: colors.hairline,
        }]}
        contentContainerStyle={hubActionStyles.content}
        scrollEnabled={menuHeight > availableHeight}
        keyboardShouldPersistTaps="handled"
      >
        {actions.map(({ label, icon: Icon, run, destructive }) => (
          <TouchableOpacity key={label} accessibilityRole="button" style={hubActionStyles.row}
            onPress={() => {
              onClose();
              run();
            }}>
            <Icon size={18} color={destructive ? colors.danger : colors.subtle} />
            <Text numberOfLines={2} style={{ color: destructive ? colors.danger : colors.text }}>{label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const hubActionStyles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 50, elevation: 12 },
  menu: { position: 'absolute', borderWidth: StyleSheet.hairlineWidth, borderRadius: webUserRadius.surface },
  content: { padding: HUB_MENU_PADDING },
  row: { height: HUB_MENU_ROW_HEIGHT, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
});

function AlbumMediaPreview({
  itemId, onViewSource, onHide, onRecall, actions, onClose, ...props
}: React.ComponentProps<typeof MobileMediaPreview> & {
  itemId: string;
  onViewSource?: () => void;
  onHide: () => void;
  onRecall?: () => void;
}) {
  const t = useLanguageStore((state) => state.t);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [menuItem, setMenuItem] = useState<string | null>(null);
  const menuOpen = menuItem === itemId;
  const closeMenu = () => setMenuItem(null);
  const top = insets.top + 8;
  const menuActions: HubMenuAction[] = [
    ...(onViewSource ? [{ label: t.collab.actionViewOriginalMessage, icon: MessageSquare, run: onViewSource }] : []),
    { label: t.collab.actionDeleteForMe, icon: EyeOff, run: onHide },
    ...(onRecall ? [{ label: t.collab.actionRecall, icon: Trash2, run: onRecall, destructive: true }] : []),
  ];

  return (
    <MobileMediaPreview
      {...props}
      presentation="inline"
      onClose={menuOpen ? closeMenu : onClose}
      actions={
        <>
          {actions}
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t.collab.moreOptions}
            accessibilityState={{ expanded: menuOpen }}
            onPress={() => setMenuItem(itemId)}
            style={mobilePreviewActionStyle}
          >
            <MoreVertical size={20} color={CircleColors.dark.text} />
          </TouchableOpacity>
        </>
      }
      overlay={menuOpen ? <HubActionMenu actions={menuActions} onClose={closeMenu}
        anchor={{ top, bottom: top + 48, right: width - 72, viewportWidth: width, viewportHeight: height }}
      /> : undefined}
    />
  );
}

function PhotoGalleryPreview<T extends PreviewPhoto>({
  photos, selected, onSelect, onClose, onViewSource, onHide, onRecall,
}: {
  photos: T[];
  selected: T;
  onSelect: (photo: T) => void;
  onClose: () => void;
  onViewSource?: () => void;
  onHide: () => void;
  onRecall?: () => void;
}) {
  const { t, locale } = useLanguageStore();
  const { width } = useWindowDimensions();
  const index = photos.findIndex((photo) => photo.id === selected.id);
  const items = photos;
  const pagerRef = useRef<FlatList<T>>(null);
  const lastItems = useRef(items);
  useEffect(() => {
    if (lastItems.current !== items && index >= 0) {
      pagerRef.current?.scrollToOffset({ offset: index * width, animated: false });
    }
    lastItems.current = items;
  }, [index, items, width]);
  const name = selected.fileUrl.split(/[?#]/)[0].split('/').pop() || 'photo.jpg';
  const uploadedAt = formatUploadDate(selected.createdAt, locale === 'vi' ? 'vi-VN' : 'en-US');

  const sender = selected.uploader?.user?.profile;
  const senderName = sender?.displayName || selected.uploader?.nickname || t.collab.memberDefault;
  const dragY = useRef(new Animated.Value(0)).current;
  const zoomScale = useRef(1);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const swipeToClose = useMemo(() => {
    const reset = () => Animated.spring(dragY, { toValue: 0, useNativeDriver: true }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesture) =>
        zoomScale.current <= 1 && gesture.numberActiveTouches === 1
        && gesture.dy > 12 && gesture.dy > Math.abs(gesture.dx) * 1.5,
      onPanResponderMove: (_, gesture) => dragY.setValue(Math.max(0, gesture.dy)),
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy >= 72 || (gesture.dy >= 28 && gesture.vy > 0.55)) {
          closeRef.current();
        } else {
          reset();
        }
      },
      onPanResponderTerminate: reset,
    });
  }, [dragY]);

  return (
    <AlbumMediaPreview
      visible
      layout="contained"
      itemId={selected.id}
      onClose={onClose}
      onViewSource={onViewSource}
      onHide={onHide}
      onRecall={onRecall}
      actions={<MobilePreviewSave key={selected.fileUrl} uri={selected.fileUrl} name={name} photo />}
      header={<PreviewSender name={senderName} avatar={sender?.avatarUrl} date={uploadedAt} />}
    >
      <Animated.View
        style={[previewStyles.photoViewport, { transform: [{ translateY: dragY }] }]}
        {...swipeToClose.panHandlers}
      >
        <FlatList
          ref={pagerRef}
          style={previewStyles.photoPager}
          horizontal
          pagingEnabled
          directionalLockEnabled
          showsHorizontalScrollIndicator={false}
          data={items}
          keyExtractor={(photo) => photo.id}
          initialScrollIndex={Math.max(index, 0)}
          getItemLayout={(_, page) => ({ length: width, offset: width * page, index: page })}
          onMomentumScrollEnd={({ nativeEvent }) => {
            const photo = items[Math.round(nativeEvent.contentOffset.x / width)];
            if (photo && photo.id !== selected.id) {
              zoomScale.current = 1;
              onSelect(photo);
            }
          }}
          renderItem={({ item }) => {
            const itemKind = 'source' in item
              ? item.mediaKind || mediaHubKind(item.fileName, item.fileUrl)
              : 'image';
            if (itemKind === 'video') {
              return (
                <View style={[previewStyles.photoPage, { width }]}>
                  {item.id === selected.id && (
                    <MomentVideoPlayer uri={item.fileUrl.split('#')[0] || item.fileUrl} style={previewStyles.photoImage}
                      controls isMuted={false} surfaceType="textureView" />
                  )}
                </View>
              );
            }
            const image = (
              <Image
                source={{ uri: item.fileUrl }}
                resizeMode="contain"
                accessibilityLabel={item.caption || t.collab.albumPhotoFallback}
                style={previewStyles.photoImage}
              />
            );
            return Platform.OS === 'ios' ? (
              <ScrollView
                style={{ width }}
                contentContainerStyle={previewStyles.photoPage}
                maximumZoomScale={3}
                alwaysBounceVertical={false}
                scrollEventThrottle={16}
                onScroll={({ nativeEvent }) => { zoomScale.current = nativeEvent.zoomScale ?? 1; }}
                centerContent
                directionalLockEnabled
                showsVerticalScrollIndicator={false}
                showsHorizontalScrollIndicator={false}
              >
                {image}
              </ScrollView>
            ) : (
              <View style={[previewStyles.photoPage, { width }]}>{image}</View>
            );
          }}
        />
      </Animated.View>
    </AlbumMediaPreview>
  );
}

const selectionStyles = StyleSheet.create({
  bar: { position: 'absolute', zIndex: 45, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', paddingLeft: 10, gap: 4, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth },
  textButton: { width: 78, minHeight: 48, justifyContent: 'center', alignItems: 'center', marginLeft: 8 },
  count: { fontSize: 12, fontWeight: '700' },
  button: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
});

function PhotoSelectionBar({
  bottom, count, onSave, onClose, saving, selectAll, remove,
}: {
  bottom: number;
  count: number;
  onSave: () => void;
  onClose: () => void;
  saving: boolean;
  selectAll?: { run: () => void; checked: boolean; disabled: boolean };
  remove?: { run: () => void; enabled: boolean; busy: boolean };
}) {
  const t = useLanguageStore((state) => state.t);
  const colors = useThemeStore((state) => state.colors);
  const { width } = useWindowDimensions();
  const barWidth = Math.min(selectAll ? 338 : 200, width - 12);
  const countWidth = Math.max(0, Math.min(76, barWidth - (selectAll ? 258 : 116)));
  const countLabel = t.common.selectedCount.replace('{count}', String(count));
  const busy = saving || Boolean(remove?.busy);
  const canSave = count > 0 && !busy;
  const canRemove = Boolean(remove?.enabled) && !busy;

  return (
    <View style={[selectionStyles.bar, { bottom, width: barWidth, backgroundColor: colors.elevated, borderColor: colors.hairline }]}>
      <Text numberOfLines={1} accessibilityLabel={countLabel} style={[selectionStyles.count, { color: colors.text, width: countWidth }]}>
        {countLabel}
      </Text>
      {selectAll && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={selectAll.checked ? t.common.deselectAll : t.common.selectAll}
          accessibilityState={{ selected: selectAll.checked, disabled: selectAll.disabled || busy }}
          disabled={selectAll.disabled || busy}
          onPress={selectAll.run}
          style={selectionStyles.textButton}
        >
          <Text numberOfLines={1} style={[selectionStyles.count, { color: selectAll.disabled || busy ? colors.subtle : colors.primary }]}>
            {selectAll.checked ? t.common.deselectAll : t.common.selectAll}
          </Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={t.collab.savePhotosAction}
        accessibilityState={{ disabled: !canSave, busy: saving }}
        disabled={!canSave}
        onPress={onSave}
        style={selectionStyles.button}
      >
        {saving ? <ActivityIndicator color={colors.primary} /> : <Download size={18} color={canSave ? colors.primary : colors.subtle} />}
      </TouchableOpacity>
      {remove && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={t.common.delete}
          accessibilityState={{ disabled: !canRemove, busy: remove.busy }}
          disabled={!canRemove}
          onPress={remove.run}
          style={selectionStyles.button}
        >
          {remove.busy ? <ActivityIndicator color={colors.danger} /> : <Trash2 size={18} color={canRemove ? colors.danger : colors.subtle} />}
        </TouchableOpacity>
      )}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={t.common.close}
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={onClose}
        style={selectionStyles.button}
      >
        <X size={18} color={colors.subtle} />
      </TouchableOpacity>
    </View>
  );
}

interface MobileAlbumsViewProps {
  circleId: string;
  onBack?: () => void;
  onViewSource?: (messageId: string, channelId?: string | null) => void;
  channelIds?: string[];
  onRegisterBack?: (handler: (() => boolean) | null) => void;
}

type HubTab = 'media' | 'links' | 'files';
type FileTypeFilter = MediaHubFileType;

export const MobileAlbumsView: React.FC<MobileAlbumsViewProps> = ({ circleId, onBack, onRegisterBack, onViewSource, channelIds = [] }) => {
  const colors = useThemeStore((s) => s.colors);
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme);
  const isDark = resolvedTheme === 'dark';
  const { t, locale } = useLanguageStore();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const photoSize = (width - 48) / 3;
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const styles = useMemo(() => createStyles(colors, isDark, photoSize), [colors, isDark, photoSize]);

  // Clearances
  const topHeaderTop = Math.max(insets.top + 8, 16);
  const bottomDockBottom = Math.max(insets.bottom + 10, 16);

  // Albums & Media Hub state
  const [albums, setAlbums] = useState<SharedAlbumEntity[]>([]);
  const [selectedAlbum, setSelectedAlbum] = useState<SharedAlbumEntity | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ completed: number; total: number } | null>(null);
  // Failed uploads stay bound to the album they were uploading to
  // (PR #259 review): retrying must never land photos in whichever
  // album is selected later.
  const [failedUploadBatch, setFailedUploadBatch] = useState<FailedUploadBatch<any> | null>(null);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);

  // 3 Bottom Tabs: 'media' | 'links' | 'files'
  const [activeTab, setActiveTab] = useState<HubTab>('media');

  const recallMessage = useRecallCircleMessage(circleId);
  const accountId = useAuthStore((state) => state.user?.id);
  const hiddenKey = accountId ? `circle_media_hidden_${accountId}_${circleId}` : null;
  const { ids: hiddenItemIds, hide: hideLocally } = useLocallyHiddenItems([
    ...(hiddenKey ? [hiddenKey] : []),
    ...channelIds.flatMap((id) => accountId ? [hiddenMessagesStorageKey(id), hiddenMessagesStorageKey(id, accountId)] : []),
  ]);
  const hiddenIds = useMemo(() => new Set(hiddenItemIds), [hiddenItemIds]);
  const [selectedHubFileId, setSelectedHubFileId] = useState<string | null>(null);
  const [hubMenu, setHubMenu] = useState<{ item: HubListItem; anchor: HubMenuAnchor } | null>(null);
  const hubViewportRef = useRef<React.ElementRef<typeof View>>(null);

  const openHubMenu = (item: HubListItem, button: React.ElementRef<typeof View>) => {
    hubViewportRef.current?.measureInWindow((viewportX, viewportY, viewportWidth, viewportHeight) => {
      button.measureInWindow((x, y, buttonWidth, buttonHeight) => {
        if (!viewportWidth || !viewportHeight || !buttonWidth || !buttonHeight) return;
        const top = y - viewportY;
        setHubMenu({
          item,
          anchor: {
            top,
            bottom: top + buttonHeight,
            right: x - viewportX + buttonWidth,
            viewportWidth,
            viewportHeight,
          },
        });
      });
    });
  };
  const [selectedHubPhotoId, setSelectedHubPhotoId] = useState<string | null>(null);
  const [hubSelection, setHubSelection] = useState<Set<string> | null>(null);
  const [isSavingHubPhotos, setIsSavingHubPhotos] = useState(false);
  const hubMediaListRef = useRef<FlatList<MediaHubMediaItem>>(null);
  const hubMediaHeaderHeight = useRef(0);
  const hubPreviewStartIndex = useRef(-1);
  const gridScopeRef = useRef<string | null>(null);
  const gridHiddenIds = useRef<Set<string>>(new Set());
  const gridRequest = useRef<{ scope: string; cursor: string; pending: boolean } | null>(null);
  const [gridManualLoad, setGridManualLoad] = useState<{ scope: string; cursor: string } | null>(null);
  const albumPhotosRef = useRef<FlatList<PhotoEntity>>(null);
  const albumPreviewStartIndex = useRef(-1);

  // Inline feedback & notice banner
  const [statusNotice, setStatusNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isConfirmingDeleteAlbum, setIsConfirmingDeleteAlbum] = useState(false);
  const [isDeletingAlbum, setIsDeletingAlbum] = useState(false);

  // Create album modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [albumTitle, setAlbumTitle] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // =========================================================================
  // GOM CHUNG TẤT CẢ BỘ LỌC (FILE TYPE, SENDER, DATE) VÀO 1 NÚT LỌC DUY NHẤT
  // =========================================================================
  const [isUnifiedFilterModalOpen, setIsUnifiedFilterModalOpen] = useState(false);
  const [isHubSearchOpen, setIsHubSearchOpen] = useState(false);
  type UnifiedFilterCategory = 'date' | 'sender' | 'fileType';
  const [unifiedFilterTab, setUnifiedFilterTab] = useState<UnifiedFilterCategory>('date');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSenderId, setSelectedSenderId] = useState<string>('ALL');
  const [draftSenderId, setDraftSenderId] = useState<string>('ALL');
  const [senderSearchQuery, setSenderSearchQuery] = useState('');

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [draftFrom, setDraftFrom] = useState('');
  const [draftTo, setDraftTo] = useState('');
  const [activeDateField, setActiveDateField] = useState<'from' | 'to'>('from');
  const [pickerMonth, setPickerMonth] = useState(() => new Date());

  const [selectedFileType, setSelectedFileType] = useState<FileTypeFilter>('ALL');
  const [draftFileType, setDraftFileType] = useState<FileTypeFilter>('ALL');

  const hubCache = useQueryClient();
  const hubAccessScope = `${circleId}:${accountId ?? ''}`;
  const [deniedHubScope, setDeniedHubScope] = useState<string | null>(null);
  const hubAccessBlocked = deniedHubScope === hubAccessScope;
  const deferredSearch = useDeferredValue(searchQuery);
  const hubParameters = {
    tab: activeTab,
    q: activeTab === 'media' ? undefined : deferredSearch.trim().slice(0, 200) || undefined,
    senderId: selectedSenderId === 'ALL' ? undefined : selectedSenderId,
    ...mediaHubDateBounds(dateFrom, dateTo),
    fileType: activeTab === 'files' && selectedFileType !== 'ALL' ? selectedFileType : undefined,
  };
  const {
    data: cachedHubPages, error: hubError, isLoading: isLoadingHub, isError: isMediaHubError, refetch: refetchMediaHub,
    fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError,
  } = useMediaHubQuery(circleId, hubParameters, (albumId, photoId) => {
    setSelectedAlbum((album) => album?.id !== albumId ? album : photoId
      ? { ...album, photos: album.photos?.filter((photo) => photo.id !== photoId) }
      : null);
    void loadAlbums();
  }, !hubAccessBlocked);
  const hubAccessDenied = hubAccessBlocked || isMediaHubAccessError(hubError);
  const hubPages = hubAccessDenied ? undefined : cachedHubPages;
  useEffect(() => {
    if (hubAccessBlocked || !isMediaHubAccessError(hubError)) return;
    setDeniedHubScope(hubAccessScope);
    setSelectedHubPhotoId(null);
    setSelectedHubFileId(null);
    setSelectedPhotoId(null);
    setSelectedAlbum(null);
    setHubMenu(null);
    setHubSelection(null);
    evictMediaHubAfterAccessError(hubCache, CIRCLE_KEYS.mediaHub(circleId), hubError);
  }, [circleId, hubAccessBlocked, hubAccessScope, hubCache, hubError]);

  const retryMediaHub = () => {
    if (hubAccessBlocked) setDeniedHubScope(null);
    else void refetchMediaHub();
  };
  const { data: circleMembers } = useCircleMembersQuery(circleId);
  const mediaItems = useMemo(() => hubPages?.pages.flatMap((page) => page.media) ?? [], [hubPages]);
  const linkItems = useMemo(() => hubPages?.pages.flatMap((page) => page.links) ?? [], [hubPages]);
  const fileItems = useMemo(() => hubPages?.pages.flatMap((page) => page.files) ?? [], [hubPages]);
  const hasUnfilteredHubItems = hubPages?.pages[0]?.hasAny ?? false;
  const hubUnavailable = hubAccessDenied || (isMediaHubError && !hubPages);

  // Check if any filter is active in Media Hub
  const hasActiveFilters = useMemo(() => {
    return (
      selectedSenderId !== 'ALL' ||
      Boolean(dateFrom) ||
      Boolean(dateTo) ||
      (activeTab === 'files' && selectedFileType !== 'ALL')
    );
  }, [selectedSenderId, dateFrom, dateTo, activeTab, selectedFileType]);

  // =========================================================================
  // CHI TIẾT ALBUM: 3 CHẤM DỌC (ĐỔI TÊN, XÓA, CHỌN) + BỘ LỌC + TÌM KIẾM EXPANDABLE
  // =========================================================================
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [renameTitleDraft, setRenameTitleDraft] = useState('');
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<Set<string>>(new Set());
  const [isBatchDeleting, setIsBatchDeleting] = useState(false);
  const [isSavingAlbumPhotos, setIsSavingAlbumPhotos] = useState(false);

  // Filter inside album (bộ lọc như ở ngoài)
  const [isAlbumFilterModalOpen, setIsAlbumFilterModalOpen] = useState(false);
  type AlbumFilterCategory = 'date' | 'sender';
  const [albumFilterTab, setAlbumFilterTab] = useState<AlbumFilterCategory>('date');
  const [selectedAlbumSenderId, setSelectedAlbumSenderId] = useState<string>('ALL');
  const [draftAlbumSenderId, setDraftAlbumSenderId] = useState<string>('ALL');
  const [albumSenderSearchQuery, setAlbumSenderSearchQuery] = useState('');

  const [albumDateFrom, setAlbumDateFrom] = useState('');
  const [albumDateTo, setAlbumDateTo] = useState('');
  const [albumDraftFrom, setAlbumDraftFrom] = useState('');
  const [albumDraftTo, setAlbumDraftTo] = useState('');
  const [albumActiveDateField, setAlbumActiveDateField] = useState<'from' | 'to'>('from');
  const [albumPickerMonth, setAlbumPickerMonth] = useState(() => new Date());

  const hasActiveAlbumFilters = useMemo(() => {
    return selectedAlbumSenderId !== 'ALL' || Boolean(albumDateFrom) || Boolean(albumDateTo);
  }, [selectedAlbumSenderId, albumDateFrom, albumDateTo]);

  useEffect(() => {
    if (onRegisterBack) {
      if (hubMenu) {
        onRegisterBack(() => {
          setHubMenu(null);
          return true;
        });
      } else if (selectedPhotoId !== null) {
        onRegisterBack(() => {
          setSelectedPhotoId(null);
          return true;
        });
      } else if (selectedHubFileId !== null) {
        onRegisterBack(() => {
          setSelectedHubFileId(null);
          return true;
        });
      } else if (selectedHubPhotoId !== null) {
        onRegisterBack(() => {
          setSelectedHubPhotoId(null);
          return true;
        });
      } else if (hubSelection || isSelectionMode) {
        onRegisterBack(() => {
          setHubSelection(null);
          setIsSelectionMode(false);
          setSelectedPhotoIds(new Set());
          return true;
        });
      } else if (isCreateModalOpen) {
        onRegisterBack(() => {
          setIsCreateModalOpen(false);
          return true;
        });
      } else if (isUnifiedFilterModalOpen) {
        onRegisterBack(() => {
          setIsUnifiedFilterModalOpen(false);
          return true;
        });
      } else if (isAlbumFilterModalOpen) {
        onRegisterBack(() => {
          setIsAlbumFilterModalOpen(false);
          return true;
        });
      } else if (selectedAlbum !== null) {
        onRegisterBack(() => {
          setIsConfirmingDeleteAlbum(false);
          setIsSelectionMode(false);
          setSelectedPhotoIds(new Set());
          setSelectedAlbum(null);
          loadAlbums();
          return true;
        });
      } else {
        onRegisterBack(null);
      }
    }
    return () => {
      onRegisterBack?.(null);
    };
  }, [
    selectedPhotoId,
    selectedHubPhotoId,
    selectedHubFileId,
    hubMenu,
    hubSelection,
    isSelectionMode,
    isCreateModalOpen,
    isUnifiedFilterModalOpen,
    isAlbumFilterModalOpen,
    selectedAlbum,
    onRegisterBack,
  ]);

  // Extract unique senders
  const uniqueSenders = useMemo(() => {
    const map = new Map<string, { id: string; name: string; avatarUrl: string | null }>();
    circleMembers?.forEach((member) => {
      const user = member.user;
      if (user?.id) map.set(user.id, {
        id: user.id,
        name: user.profile?.displayName || member.nickname || t.collab.memberDefault,
        avatarUrl: user.profile?.avatarUrl ?? null,
      });
    });
    albums.forEach((alb) => {
      const u = alb.creator?.user;
      if (u?.id) {
        map.set(u.id, {
          id: u.id,
          name: u.profile?.displayName || t.collab.memberDefault,
          avatarUrl: map.get(u.id)?.avatarUrl ?? u.profile?.avatarUrl ?? null,
        });
      }
    });
    mediaItems.forEach((m) => {
      const u = m.uploader?.user;
      if (u?.id) {
        map.set(u.id, {
          id: u.id,
          name: u.profile?.displayName || t.collab.memberDefault,
          avatarUrl: map.get(u.id)?.avatarUrl ?? u.profile?.avatarUrl ?? null,
        });
      }
    });
    linkItems.forEach((l) => {
      const u = l.sender?.user;
      if (u?.id) {
        map.set(u.id, {
          id: u.id,
          name: u.profile?.displayName || t.collab.memberDefault,
          avatarUrl: map.get(u.id)?.avatarUrl ?? u.profile?.avatarUrl ?? null,
        });
      }
    });
    fileItems.forEach((f) => {
      const u = f.sender?.user;
      if (u?.id) {
        map.set(u.id, {
          id: u.id,
          name: u.profile?.displayName || t.collab.memberDefault,
          avatarUrl: map.get(u.id)?.avatarUrl ?? u.profile?.avatarUrl ?? null,
        });
      }
    });
    return Array.from(map.values());
  }, [circleMembers, albums, mediaItems, linkItems, fileItems, t]);

  // Extract senders in current Album
  const albumSenders = useMemo(() => {
    const map = new Map<string, { id: string; name: string; avatarUrl: string | null }>();
    const memberAvatars = new Map<string, string | null>();
    circleMembers?.forEach((m) => {
      if (m.user?.id) memberAvatars.set(m.user.id, m.user.profile?.avatarUrl ?? null);
    });
    (selectedAlbum?.photos || []).forEach((p) => {
      const u = p.uploader?.user;
      if (u?.id) {
        map.set(u.id, {
          id: u.id,
          name: u.profile?.displayName || t.collab.memberDefault,
          avatarUrl: memberAvatars.get(u.id) ?? u.profile?.avatarUrl ?? null,
        });
      }
    });
    return Array.from(map.values());
  }, [selectedAlbum, circleMembers, t]);

  // Filtered Albums in Hub
  const filteredAlbums = useMemo(() => {
    const result = albums.filter((alb) => {
      if (selectedSenderId !== 'ALL' && alb.creator?.user?.id !== selectedSenderId) {
        return false;
      }
      if (!isMediaHubDateWithinRange(alb.updatedAt || alb.createdAt, dateFrom, dateTo)) {
        return false;
      }
      if (activeTab !== 'media' && searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          alb.albumTitle.toLowerCase().includes(q) ||
          (alb.description && alb.description.toLowerCase().includes(q))
        );
      }
      return true;
    });
    return result.sort((a, b) => {
      const timeA = new Date(a.updatedAt).getTime();
      const timeB = new Date(b.updatedAt).getTime();
      return timeB - timeA;
    });
  }, [albums, selectedSenderId, dateFrom, dateTo, searchQuery, activeTab]);

  // Filtered Media in Hub
  const filteredMediaItems = useMemo(() =>
    mediaItems.filter((item) => !hiddenIds.has(item.id) && !(item.messageId && hiddenIds.has(item.messageId))),
  [mediaItems, hiddenIds]);
  const filteredLinkItems = useMemo(() =>
    linkItems.filter((item) => !hiddenIds.has(item.id) && !(item.messageId && hiddenIds.has(item.messageId))),
  [linkItems, hiddenIds]);
  const filteredFileItems = useMemo(() =>
    fileItems.filter((item) => !hiddenIds.has(item.id) && !(item.messageId && hiddenIds.has(item.messageId))),
  [fileItems, hiddenIds]);

  useEffect(() => {
    const visible = new Set(filteredMediaItems.map((item) => item.id));
    setHubSelection((current) => {
      if (!current?.size) return current;
      const next = new Set([...current].filter((id) => visible.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [filteredMediaItems]);
  const selectedHubPhoto = findMediaHubPreview(filteredMediaItems, selectedHubPhotoId, !hubUnavailable);
  const selectedHubFile = findMediaHubPreview(filteredFileItems, selectedHubFileId, !hubUnavailable);
  useEffect(() => {
    if (selectedHubPhotoId && !selectedHubPhoto) setSelectedHubPhotoId(null);
    if (selectedHubFileId && !selectedHubFile) setSelectedHubFileId(null);
  }, [selectedHubPhotoId, selectedHubPhoto, selectedHubFileId, selectedHubFile]);


  // Filtered Photos in Album
  const filteredAlbumPhotos = useMemo(() => {
    if (!selectedAlbum?.photos) return [];
    return selectedAlbum.photos.filter((p) => {
      if (hiddenIds.has(p.id)) return false;
      if (selectedAlbumSenderId !== 'ALL' && p.uploader?.user?.id !== selectedAlbumSenderId) {
        return false;
      }
      if (!isMediaHubDateWithinRange(p.createdAt, albumDateFrom, albumDateTo)) {
        return false;
      }
      return true;
    });
  }, [selectedAlbum, selectedAlbumSenderId, albumDateFrom, albumDateTo, hiddenIds]);
  const selectedAlbumPhotos = filteredAlbumPhotos.filter((photo) => selectedPhotoIds.has(photo.id));
  const areAllAlbumPhotosSelected = filteredAlbumPhotos.length > 0
    && selectedAlbumPhotos.length === filteredAlbumPhotos.length;
  const canDeleteAlbumSelection = Boolean(accountId && selectedAlbumPhotos.length > 0
    && selectedAlbumPhotos.every((photo) => (photo.uploader?.userId || photo.uploader?.user?.id) === accountId));

  useEffect(() => {
    setSelectedPhotoIds((previous) => {
      const visible = new Set(filteredAlbumPhotos.map((photo) => photo.id));
      const next = new Set([...previous].filter((id) => visible.has(id)));
      return next.size === previous.size ? previous : next;
    });
  }, [filteredAlbumPhotos]);

  const selectedPhotoIndex = filteredAlbumPhotos.findIndex((photo) => photo.id === selectedPhotoId);
  const selectedPhoto = hubAccessDenied ? undefined : filteredAlbumPhotos[selectedPhotoIndex];

  const closePhoto = () => {
    setSelectedPhotoId(null);
    if (selectedPhotoIndex < 0 || albumPreviewStartIndex.current === selectedPhotoIndex) return;
    albumPhotosRef.current?.scrollToIndex({ index: Math.floor(selectedPhotoIndex / 3), animated: false, viewPosition: 0.5 });
  };

  const closeHubPhoto = () => {
    setSelectedHubPhotoId(null);
    const index = filteredMediaItems.findIndex((photo) => photo.id === selectedHubPhoto?.id);
    if (index < 0 || index === hubPreviewStartIndex.current) return;
    const rowTop = hubMediaHeaderHeight.current + Math.floor(index / 3) * (photoSize + 6);
    hubMediaListRef.current?.scrollToOffset({ offset: Math.max(0, rowTop), animated: false });
  };

  const showNotice = (message: string, type: 'success' | 'error' = 'success') => {
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    setStatusNotice({ type, message });
    statusTimerRef.current = setTimeout(() => setStatusNotice(null), 3000);
  };

  const loadAlbums = async () => {
    try {
      setIsLoading(true);
      const data = await getAlbumsApi(circleId);
      setAlbums(data);
    } catch (err: any) {
      showNotice(err?.message || t.collab.loadAlbumsError, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadAlbums();
  }, [circleId]);



  const loadAlbumDetail = async (albumId: string) => {
    try {
      setIsLoading(true);
      const data = await getAlbumDetailApi(circleId, albumId);
      setSelectedAlbum(data);
      setSelectedAlbumSenderId('ALL');
      setAlbumDateFrom('');
      setAlbumDateTo('');
      setIsSelectionMode(false);
      setSelectedPhotoIds(new Set());
    } catch (err: any) {
      showNotice(err?.message || t.collab.loadAlbumDetailError, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // Create album (Tên Album only)
  const handleCreateAlbum = async () => {
    if (!albumTitle.trim()) {
      setFormError(t.collab.enterAlbumNameError);
      return;
    }
    try {
      setIsCreating(true);
      await createAlbumApi(circleId, {
        albumTitle: albumTitle.trim(),
      });
      setAlbumTitle('');
      setIsCreateModalOpen(false);
      showNotice(t.collab.albumCreatedSuccess || (getUiExt(locale).newAlbumCreated), 'success');
      loadAlbums();
    } catch (err: any) {
      setFormError(err?.message || t.collab.createAlbumError);
    } finally {
      setIsCreating(false);
    }
  };

  // Confirm rename album
  const handleConfirmRenameAlbum = async () => {
    if (!selectedAlbum) return;
    const trimmed = renameTitleDraft.trim();
    if (!trimmed || trimmed === selectedAlbum.albumTitle) {
      setIsRenameModalOpen(false);
      return;
    }
    try {
      await updateAlbumApi(circleId, selectedAlbum.id, {
        albumTitle: trimmed,
        description: selectedAlbum.description || undefined,
      });
      setSelectedAlbum((prev) => (prev ? { ...prev, albumTitle: trimmed } : null));
      setIsRenameModalOpen(false);
      showNotice(t.collab.editAlbumSave || (getUiExt(locale).changesSaved), 'success');
      loadAlbums();
    } catch (err: any) {
      showNotice(err?.message || (t.collab.renameAlbumError || (getUiExt(locale).couldNotRenameAlbum)), 'error');
    }
  };

  // Delete entire album
  const handleConfirmDeleteAlbum = async () => {
    if (!selectedAlbum) return;
    try {
      setIsDeletingAlbum(true);
      await deleteAlbumApi(circleId, selectedAlbum.id);
      setFailedUploadBatch((prev) => (prev && prev.albumId === selectedAlbum.id ? null : prev));
      setSelectedAlbum(null);
      setIsConfirmingDeleteAlbum(false);
      showNotice(t.common.deleteSuccess || (getUiExt(locale).albumDeleted), 'success');
      loadAlbums();
    } catch (err: any) {
      showNotice(err?.message || t.collab.deleteAlbumError, 'error');
    } finally {
      setIsDeletingAlbum(false);
    }
  };

  // Add photos to album — parity with web (issue #250): pool of 3 parallel
  // uploads, original quality, per-file progress, progressive commit, and
  // failed files kept for retry instead of being silently dropped.
  const uploadAlbumAssets = async (assets: any[], targetAlbumId: string) => {
    if (!targetAlbumId || assets.length === 0) return;

    setIsUploading(true);
    setUploadProgress({ completed: 0, total: assets.length });
    const failed: any[] = [];
    let completedCount = 0;
    let cursor = 0;
    const poolLimit = 3;

    const runWorker = async () => {
      while (cursor < assets.length) {
        const index = cursor++;
        const asset = assets[index];
        if (!asset) continue;
        try {
          const uploadedRes = await uploadMobileMedia({
            folder: 'albums',
            circleId,
            uri: asset.uri,
            fileName: asset.fileName ?? undefined,
            contentType: asset.mimeType ?? undefined,
          });
          // Progressive commit: the photo appears in the album right away.
          await addPhotosApi(circleId, targetAlbumId, {
            photos: [{ fileUrl: uploadedRes.publicUrl }],
          });
        } catch (uploadErr) {
          console.error('Failed to upload image:', uploadErr);
          failed.push(asset);
        } finally {
          completedCount++;
          setUploadProgress({ completed: completedCount, total: assets.length });
        }
      }
    };

    await Promise.allSettled(
      Array.from({ length: Math.min(poolLimit, assets.length) }, () => runWorker()),
    );

    setFailedUploadBatch(createFailedUploadBatch(targetAlbumId, failed));
    setIsUploading(false);
    setUploadProgress(null);
    await loadAlbumDetail(targetAlbumId);
    loadAlbums();
    if (failed.length === 0) {
      showNotice(t.collab.albumUploadSuccess || (getUiExt(locale).photosAddedToAlbum), 'success');
    }
  };

  const handlePickAndUploadPhotos = async () => {
    if (!selectedAlbum) return;
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showNotice(t.collab.permissionDenied || (getUiExt(locale).photoLibraryPermissionRequired), 'error');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 1,
      });

      if (result.canceled || !result.assets?.length) return;
      await uploadAlbumAssets(result.assets, selectedAlbum.id);
    } catch (err: any) {
      showNotice(err?.message || t.collab.uploadPhotoAlbumError, 'error');
    }
  };

  const handleRetryFailedUploads = async () => {
    if (!failedUploadBatch || isUploading) return;
    const batch = failedUploadBatch;
    setFailedUploadBatch(null);
    await uploadAlbumAssets(batch.assets, retryTargetAlbumId(batch));
  };

  const confirmHideItem = (photo: PreviewPhoto | HubListItem, close?: () => void) => {
    if (!hiddenKey) return;
    const hasMessage = 'messageId' in photo && Boolean(photo.messageId) && Boolean(photo.channelId);
    const key = hasMessage && photo.channelId ? hiddenMessagesStorageKey(photo.channelId, accountId) : hiddenKey;
    const id = ('messageId' in photo && photo.messageId) || photo.id;
    Alert.alert(t.collab.deleteForMeConfirmTitle, t.collab.deleteForMeConfirmDesc, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.collab.actionDeleteForMe,
        style: 'destructive',
        onPress: () => {
          void hideLocally(key, id).then(() => {
            close?.();
            showNotice(t.collab.deleteForMeNotice);
          }).catch(() => showNotice(t.common.error, 'error'));
        },
      },
    ]);
  };

  const confirmRecallItem = (messageId: string) => {
    Alert.alert(t.collab.recallConfirmTitle, t.collab.recallConfirmDesc, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.collab.actionRecall,
        style: 'destructive',
        onPress: () => {
          void recallMessage.mutateAsync(messageId).then(() => {
            showNotice(t.collab.recallSuccessNotice);
          }).catch(() => showNotice(t.chat.recallError, 'error'));
        },
      },
    ]);
  };

  const confirmRecallAlbumPhoto = (photo: PhotoEntity) => {
    const albumId = selectedAlbum?.id;
    if (!albumId || !accountId || (photo.uploader?.userId || photo.uploader?.user?.id) !== accountId) return;
    Alert.alert(t.collab.recallAlbumPhotoTitle, t.collab.recallAlbumPhotoDesc, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.collab.actionRecall,
        style: 'destructive',
        onPress: () => {
          void deletePhotoApi(circleId, photo.id).then(() => {
            setSelectedAlbum((album) => album?.id === albumId
              ? { ...album, photos: album.photos?.filter((item) => item.id !== photo.id) }
              : album);
            setSelectedPhotoId((id) => id === photo.id ? null : id);
            showNotice(t.collab.recallSuccessNotice);
            void loadAlbums();
          }).catch(() => showNotice(t.collab.deletePhotoError, 'error'));
        },
      },
    ]);
  };

  // Multi-select toggle
  const toggleHubPhoto = (id: string) => {
    void Haptics.selectionAsync();
    setHubSelection((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const saveSelectedHubPhotos = async () => {
    if (!hubSelection?.size || isSavingHubPhotos) return;
    const selected = mediaItems.filter((item) => hubSelection.has(item.id));
    if (!selected.length) return;
    setIsSavingHubPhotos(true);
    try {
      const permitted = await savePreviewPhotos(selected.map((item) => ({
        id: item.id,
        uri: item.fileUrl,
        name: item.fileName || item.fileUrl.split(/[?#]/)[0].split('/').pop() || 'photo.jpg',
      })), (photo) => {
        setHubSelection((remaining) => remaining && new Set(
          [...remaining].filter((id) => id !== photo.id),
        ));
      });
      if (!permitted) {
        Alert.alert(t.collab.permissionDenied);
        return;
      }
      setHubSelection(null);
      showNotice(t.chat.downloadImageSuccess);
    } catch {
      showNotice(t.chat.fileLoadError, 'error');
    } finally {
      setIsSavingHubPhotos(false);
    }
  };

  const handleToggleSelectPhoto = (photoId: string) => {
    Haptics.selectionAsync();
    setSelectedPhotoIds((prev) => {
      const next = new Set(prev);
      if (next.has(photoId)) next.delete(photoId);
      else next.add(photoId);
      return next;
    });
  };

  const exitAlbumSelection = () => {
    setSelectedPhotoIds(new Set());
    setIsSelectionMode(false);
  };

  const selectAllAlbumPhotos = () => {
    setSelectedPhotoIds(new Set(areAllAlbumPhotosSelected ? [] : filteredAlbumPhotos.map((photo) => photo.id)));
  };

  const saveSelectedAlbumPhotos = async () => {
    if (!selectedAlbumPhotos.length || isSavingAlbumPhotos || isBatchDeleting) return;
    setIsSavingAlbumPhotos(true);
    try {
      const permitted = await savePreviewPhotos(
        selectedAlbumPhotos.map((photo) => ({
          uri: photo.fileUrl,
          name: photo.fileUrl.split(/[?#]/)[0].split('/').pop() || 'photo.jpg',
        })),
      );
      if (!permitted) {
        Alert.alert(t.collab.permissionDenied);
      } else {
        showNotice(t.chat.downloadImageSuccess);
      }
    } catch {
      showNotice(t.chat.fileLoadError, 'error');
    } finally {
      setIsSavingAlbumPhotos(false);
    }
  };

  const handleBatchDeletePhotos = () => {
    if (!canDeleteAlbumSelection || isBatchDeleting || isSavingAlbumPhotos) return;
    const count = selectedAlbumPhotos.length;
    Alert.alert(t.common.delete, t.collab.batchDeletePhotosConfirm.replace('{count}', String(count)), [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: async () => {
          setIsBatchDeleting(true);
          const results = await Promise.allSettled(selectedAlbumPhotos.map((photo) => deletePhotoApi(circleId, photo.id)));
          const deleted = new Set(selectedAlbumPhotos.filter((_, index) => results[index]?.status === 'fulfilled').map((photo) => photo.id));
          setSelectedAlbum((previous) => previous && {
            ...previous,
            photos: previous.photos?.filter((photo) => !deleted.has(photo.id)),
          });
          setSelectedPhotoIds((current) => new Set([...current].filter((id) => !deleted.has(id))));
          setIsBatchDeleting(false);
          if (deleted.size === count) {
            exitAlbumSelection();
            showNotice(t.collab.batchDeletePhotosSuccess.replace('{count}', String(count)));
          } else {
            showNotice(t.collab.deletePhotoError, 'error');
          }
          void loadAlbums();
        },
      },
    ]);
  };

  // Visual Image Search (ScanSearch icon) -> thông báo tính năng đang được hoàn thiện luôn
  const handleImageSearch = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    showNotice(t.collab.imageSearchComingSoon || (getUiExt(locale).imageSearchIsComingSoon), 'success');
  };

  const handleCopyLink = async (url: string) => {
    const copied = await copyTextSafe(url);
    if (!copied) {
      showNotice(t.common.error, 'error');
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    showNotice(t.collab.copyLinkSuccess);
  };

  const openHubLink = (url: string) => {
    if (!/^https?:\/\//i.test(url)) return;
    void Linking.openURL(url).catch(() => showNotice(t.common.error, 'error'));
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '0 KB';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const renderNoticeBanner = () =>
    statusNotice ? (
      <View pointerEvents="none" style={[styles.noticeWrapper, { top: topHeaderTop + 46 }]}>
        <View
          style={[
            styles.noticeBanner,
            {
              backgroundColor: statusNotice.type === 'error' ? colors.danger : colors.primary,
              borderColor: colors.hairline,
            },
          ]}
        >
          <Text style={[styles.noticeText, { color: MOBILE_PALETTE.white }]}>{statusNotice.message}</Text>
        </View>
      </View>
    ) : null;

  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  const formatShortDate = (dStr: string) => {
    if (!dStr) return '';
    const parts = dStr.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return dStr;
  };

  // Open Unified Filter Modal (init drafts)
  const handleOpenUnifiedFilterModal = () => {
    setDraftSenderId(selectedSenderId);
    setDraftFrom(dateFrom);
    setDraftTo(dateTo);
    setDraftFileType(selectedFileType);
    setActiveDateField('from');
    setUnifiedFilterTab(
      activeTab === 'files' && selectedFileType !== 'ALL'
        ? 'fileType'
        : selectedSenderId !== 'ALL'
        ? 'sender'
        : 'date',
    );
    setIsUnifiedFilterModalOpen(true);
  };

  // Apply Unified Filters in Hub
  const handleApplyUnifiedFilters = () => {
    setSelectedSenderId(draftSenderId);
    setDateFrom(draftFrom);
    setDateTo(draftTo);
    setSelectedFileType(draftFileType);
    setIsUnifiedFilterModalOpen(false);
  };

  // Reset Unified Filters
  const handleResetUnifiedFilters = () => {
    setDraftSenderId('ALL');
    setDraftFrom('');
    setDraftTo('');
    setDraftFileType('ALL');
  };

  // Open Album Filter Modal (init drafts)
  const handleOpenAlbumFilterModal = () => {
    setDraftAlbumSenderId(selectedAlbumSenderId);
    setAlbumDraftFrom(albumDateFrom);
    setAlbumDraftTo(albumDateTo);
    setAlbumActiveDateField('from');
    setAlbumFilterTab(selectedAlbumSenderId !== 'ALL' ? 'sender' : 'date');
    setIsAlbumFilterModalOpen(true);
  };

  // Apply Album Filters
  const handleApplyAlbumFilters = () => {
    setSelectedAlbumSenderId(draftAlbumSenderId);
    setAlbumDateFrom(albumDraftFrom);
    setAlbumDateTo(albumDraftTo);
    setIsAlbumFilterModalOpen(false);
  };

  // Reset Album Filters
  const handleResetAlbumFilters = () => {
    setDraftAlbumSenderId('ALL');
    setAlbumDraftFrom('');
    setAlbumDraftTo('');
  };

  // Render Calendar Sub-component for Filter Modals
  const renderCalendarPicker = (
    dFrom: string,
    setDFrom: (s: string) => void,
    dTo: string,
    setDTo: (s: string) => void,
    actField: 'from' | 'to',
    setActField: (f: 'from' | 'to') => void,
    pMonth: Date,
    setPMonth: React.Dispatch<React.SetStateAction<Date>>,
  ) => {
    const year = pMonth.getFullYear();
    const month = pMonth.getMonth(); // 0-11
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    let firstDayIndex = new Date(year, month, 1).getDay() - 1;
    if (firstDayIndex < 0) firstDayIndex = 6;

    const weekdays = locale === 'vi'
      ? ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
      : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

    const handleSelectDay = (day: number) => {
      const dayKey = `${year}-${pad(month + 1)}-${pad(day)}`;
      if (actField === 'from') {
        setDFrom(dayKey);
        setActField('to');
      } else {
        if (dFrom && dayKey < dFrom) {
          setDFrom(dayKey);
          setDTo('');
        } else {
          setDTo(dayKey);
        }
      }
    };

    return (
      <View style={{ marginTop: 2 }}>
        {/* From / To Date Selection Tabs */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActField('from')}
            style={[
              {
                flex: 1,
                paddingVertical: 6,
                paddingHorizontal: 6,
                borderRadius: 8,
                borderWidth: 1,
                alignItems: 'center',
              },
              actField === 'from'
                ? { borderColor: colors.primary, backgroundColor: isDark ? 'rgba(13,148,136,0.18)' : 'rgba(13,148,136,0.08)' }
                : { borderColor: colors.hairline, backgroundColor: colors.canvas },
            ]}
          >
            <Text style={{ fontSize: 10, color: colors.subtle, fontWeight: '600' }}>
              {t.collab.filterDateFrom}:
            </Text>
            <Text style={{ fontSize: 11, fontWeight: '700', color: dFrom ? colors.text : colors.subtle }} numberOfLines={1}>
              {dFrom ? formatShortDate(dFrom) : '--/--/----'}
            </Text>
          </TouchableOpacity>

          <Text style={{ fontSize: 11, color: colors.subtle, fontWeight: '700' }}>—</Text>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActField('to')}
            style={[
              {
                flex: 1,
                paddingVertical: 6,
                paddingHorizontal: 6,
                borderRadius: 8,
                borderWidth: 1,
                alignItems: 'center',
              },
              actField === 'to'
                ? { borderColor: colors.primary, backgroundColor: isDark ? 'rgba(13,148,136,0.18)' : 'rgba(13,148,136,0.08)' }
                : { borderColor: colors.hairline, backgroundColor: colors.canvas },
            ]}
          >
            <Text style={{ fontSize: 10, color: colors.subtle, fontWeight: '600' }}>
              {t.collab.filterDateTo}:
            </Text>
            <Text style={{ fontSize: 11, fontWeight: '700', color: dTo ? colors.text : colors.subtle }} numberOfLines={1}>
              {dTo ? formatShortDate(dTo) : '--/--/----'}
            </Text>
          </TouchableOpacity>
        </View>

        {(dFrom || dTo) ? (
          <TouchableOpacity
            onPress={() => {
              setDFrom('');
              setDTo('');
              setActField('from');
            }}
            style={{ alignSelf: 'flex-end', marginBottom: 6 }}
          >
            <Text style={{ fontSize: 11, color: colors.danger, fontWeight: '600' }}>
              {t.common.clear || (getUiExt(locale).clearDate)}
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* Month & Year Navigation (hỗ trợ chuyển tháng và chuyển năm nhanh) */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, paddingHorizontal: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
            <TouchableOpacity
              onPress={() => setPMonth((p) => new Date(p.getFullYear() - 1, p.getMonth(), 1))}
              style={{ padding: 4, borderRadius: 6, backgroundColor: colors.wash }}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityLabel="-1 year"
            >
              <ChevronsLeft size={14} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setPMonth((p) => new Date(p.getFullYear(), p.getMonth() - 1, 1))}
              style={{ padding: 4, borderRadius: 6, backgroundColor: colors.wash }}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityLabel="-1 month"
            >
              <ChevronLeft size={14} color={colors.text} />
            </TouchableOpacity>
          </View>

          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
            {locale === 'vi' ? `Tháng ${pad(month + 1)}, ${year}` : `Month ${pad(month + 1)}, ${year}`}
          </Text>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
            <TouchableOpacity
              onPress={() => setPMonth((p) => new Date(p.getFullYear(), p.getMonth() + 1, 1))}
              style={{ padding: 4, borderRadius: 6, backgroundColor: colors.wash }}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityLabel="+1 month"
            >
              <ChevronRight size={14} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setPMonth((p) => new Date(p.getFullYear() + 1, p.getMonth(), 1))}
              style={{ padding: 4, borderRadius: 6, backgroundColor: colors.wash }}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityLabel="+1 year"
            >
              <ChevronsRight size={14} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Weekdays Row */}
        <View style={{ flexDirection: 'row', width: '100%', marginBottom: 4 }}>
          {weekdays.map((w) => (
            <View key={w} style={{ width: '14.28%', alignItems: 'center' }}>
              <Text style={{ fontSize: 10, fontWeight: '700', color: colors.subtle }}>{w}</Text>
            </View>
          ))}
        </View>

        {/* Days Grid */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: '100%' }}>
          {Array.from({ length: firstDayIndex }).map((_, i) => (
            <View key={`blank-${i}`} style={{ width: '14.28%', height: 28 }} />
          ))}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const dayKey = `${year}-${pad(month + 1)}-${pad(day)}`;
            const isFrom = dayKey === dFrom;
            const isTo = dayKey === dTo;
            const isSelected = isFrom || isTo;
            const isInRange = Boolean(dFrom && dTo && dayKey > dFrom && dayKey < dTo);

            return (
              <TouchableOpacity
                key={dayKey}
                activeOpacity={0.7}
                onPress={() => handleSelectDay(day)}
                style={{
                  width: '14.28%',
                  height: 28,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <View
                  style={[
                    {
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                    },
                    isSelected && { backgroundColor: colors.primary },
                    isInRange && {
                      backgroundColor: isDark ? 'rgba(13,148,136,0.25)' : 'rgba(13,148,136,0.15)',
                      borderRadius: 0,
                      width: '100%',
                    },
                  ]}
                >
                  <Text
                    style={[
                      { fontSize: 11, fontWeight: '600', color: colors.text },
                      isSelected && { color: colors.onPrimary, fontWeight: '700' },
                      isInRange && { color: colors.primary, fontWeight: '700' },
                    ]}
                  >
                    {day}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  // =========================================================================
  // VIEW: ALBUM DETAIL
  // =========================================================================
  if (selectedAlbum) {
    const creatorName =
      selectedAlbum.creator?.user?.profile?.displayName || t.collab.memberDefault;
    const countText = t.collab.albumPhotoUnit.replace(
      '{count}',
      String(selectedAlbum.photos?.length || 0),
    );
    const creatorText = t.collab.calendarCreatorLabel.replace('{name}', creatorName);

    return (
      <View style={[styles.container, { backgroundColor: colors.canvas }]}>
        {renderNoticeBanner()}

        {/* Pinned Top Header Row in Album Detail */}
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            top: topHeaderTop,
            left: 14,
            right: 14,
            zIndex: 40,
            gap: 8,
          }}
        >
          <MobileUtilityHeader
            title={selectedAlbum.albumTitle}
            position="relative"
            onBack={() => {
              setIsConfirmingDeleteAlbum(false);
              setIsSelectionMode(false);
              setSelectedPhotoIds(new Set());
              setSelectedAlbum(null);
              loadAlbums();
            }}
          >
            {/* ScanSearch Icon: Tìm kiếm bằng hình ảnh trong album */}
            <MobileUtilityIconButton
              onPress={handleImageSearch}
              accessibilityLabel={t.collab.imageSearchBtn}
            >
              <ScanSearch size={16} color={colors.primary} />
            </MobileUtilityIconButton>

            {/* Filter Button (có bộ lọc như ở ngoài) */}
            <MobileUtilityIconButton
              onPress={handleOpenAlbumFilterModal}
              selected={hasActiveAlbumFilters}
              accessibilityLabel={t.collab.filterBySender}
            >
              <Filter
                size={15}
                color={hasActiveAlbumFilters ? colors.onPrimary : colors.text}
              />
            </MobileUtilityIconButton>

            {/* + Thêm ảnh Button */}
            <MobileUtilityIconButton
              onPress={handlePickAndUploadPhotos}
              disabled={isUploading}
              primary
              accessibilityLabel={t.collab.addPhotosBtn}
            >
              {isUploading ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <Plus size={16} color={colors.onPrimary} />
              )}
            </MobileUtilityIconButton>

            {/* 3 Chấm Dọc (Đổi tên, Chọn, Xóa) */}
            <MobileUtilityIconButton
              onPress={() => setIsMoreMenuOpen(true)}
              accessibilityLabel={t.collab.moreOptions || (getUiExt(locale).moreOptions)}
            >
              <MoreVertical size={16} color={colors.text} />
            </MobileUtilityIconButton>
          </MobileUtilityHeader>
        </View>

        {/* Upload progress + failed-retry bar (issue #250, parity with web) */}
        {uploadProgress && (
          <View
            style={[
              styles.inlineConfirmCard,
              {
                top: topHeaderTop + 48,
                backgroundColor: colors.surface,
                borderColor: colors.hairline,
              },
            ]}
          >
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={[styles.inlineConfirmText, { color: colors.text }]}>
              {`${t.common.uploading} (${uploadProgress.completed}/${uploadProgress.total})`}
            </Text>
          </View>
        )}
        {!uploadProgress && shouldShowRetryBar(failedUploadBatch, selectedAlbum?.id) && (
          <View
            style={[
              styles.inlineConfirmCard,
              {
                top: topHeaderTop + 48,
                backgroundColor: colors.surface,
                borderColor: MOBILE_PALETTE.dangerDark,
              },
            ]}
          >
            <Text style={[styles.inlineConfirmText, { color: colors.text }]}>
              {t.collab.albumUploadFailedCount.replace('{count}', String(failedUploadBatch?.assets.length ?? 0))}
            </Text>
            <View style={styles.inlineConfirmActions}>
              <TouchableOpacity
                onPress={handleRetryFailedUploads}
                style={[styles.inlineCancelBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
              >
                <Text style={styles.inlineDangerText}>{t.common.retry}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setFailedUploadBatch(null)}
                style={[styles.inlineCancelBtn, { backgroundColor: colors.wash, borderColor: colors.hairline }]}
              >
                <Text style={[styles.inlineCancelText, { color: colors.text }]}>
                  {t.common.cancel}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Inline 2-step Confirm Bar for Deleting Album */}
        {isConfirmingDeleteAlbum && (
          <View
            style={[
              styles.inlineConfirmCard,
              {
                top: topHeaderTop + 48,
                backgroundColor: colors.surface,
                borderColor: MOBILE_PALETTE.dangerDark,
              },
            ]}
          >
            <Text style={[styles.inlineConfirmText, { color: colors.text }]}>
              {t.collab.deleteAlbumConfirm}
            </Text>
            <View style={styles.inlineConfirmActions}>
              <TouchableOpacity
                disabled={isDeletingAlbum}
                onPress={() => setIsConfirmingDeleteAlbum(false)}
                style={[styles.inlineCancelBtn, { backgroundColor: colors.wash, borderColor: colors.hairline }]}
              >
                <Text style={[styles.inlineCancelText, { color: colors.text }]}>{t.common.cancel}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={isDeletingAlbum}
                onPress={handleConfirmDeleteAlbum}
                style={styles.inlineDangerBtn}
              >
                {isDeletingAlbum ? (
                  <ActivityIndicator size="small" color={MOBILE_PALETTE.white} />
                ) : (
                  <Text style={styles.inlineDangerText}>{t.common.delete}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Photos Grid */}
        {isLoading ? (
          <MobileLoadingIndicator label={t.common.loading} size="large" style={{ marginTop: topHeaderTop + 80 }} />
        ) : (
          <FlatList
            ref={albumPhotosRef}
            data={filteredAlbumPhotos}
            onScrollToIndexFailed={({ index, averageItemLength }) => {
              const offset = topHeaderTop + 50 + index * (averageItemLength || photoSize + 6);
              albumPhotosRef.current?.scrollToOffset({ offset, animated: false });
            }}
            keyExtractor={(item) => item.id}
            numColumns={3}
            windowSize={5}
            initialNumToRender={9}
            maxToRenderPerBatch={6}
            removeClippedSubviews={Platform.OS !== 'web'}
            contentContainerStyle={[
              styles.photosGrid,
              {
                paddingTop: topHeaderTop + 50 + (isConfirmingDeleteAlbum ? 94 : 0),
                paddingBottom: Math.max(insets.bottom + (isSelectionMode ? 96 : 40), 60),
              },
            ]}
            ListHeaderComponent={
              <View style={[styles.albumMetaPill, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                <View style={styles.metaRow}>
                  <Text style={[styles.metaText, { color: colors.subtle }]}>{countText}</Text>
                  <Text style={[styles.metaDot, { color: colors.subtle }]}>•</Text>
                  <Text style={[styles.metaText, { color: colors.subtle }]}>{creatorText}</Text>

                </View>
              </View>
            }
            renderItem={({ item }) => {
              const isSelected = selectedPhotoIds.has(item.id);
              const uploader = item.uploader?.user?.profile;
              const uploaderName = uploader?.displayName || item.uploader?.nickname || t.collab.memberDefault;
              return (
                <TouchableOpacity
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={item.caption || t.collab.albumUploadedBy.replace('{name}', uploaderName)}
                  accessibilityState={{ selected: isSelected }}
                  onLongPress={() => {
                    if (isSelectionMode) return;
                    void Haptics.selectionAsync();
                    setIsSelectionMode(true);
                    setSelectedPhotoIds(new Set([item.id]));
                  }}
                  onPress={() => {
                    if (isSelectionMode) {
                      handleToggleSelectPhoto(item.id);
                    } else {
                      albumPreviewStartIndex.current = filteredAlbumPhotos.findIndex((photo) => photo.id === item.id);
                      setSelectedPhotoId(item.id);
                    }
                  }}
                  style={[styles.photoThumbWrapper, isSelected && { borderWidth: 2, borderColor: colors.primary }]}
                >
                  <Image
                    source={{ uri: buildImageKitThumbnailUrl(item.fileUrl, 'grid'), cache: 'force-cache' }}
                    style={styles.photoThumb}
                  />
                  <MediaUploaderAvatar name={uploaderName} uri={uploader?.avatarUrl} />
                  {isSelectionMode && (
                    <View
                      style={[
                        styles.selectCheckbox,
                        isSelected
                          ? { backgroundColor: colors.primary, borderColor: colors.primary }
                          : { backgroundColor: 'rgba(0,0,0,0.4)', borderColor: MOBILE_PALETTE.white },
                      ]}
                    >
                      {isSelected && <Check size={12} color={MOBILE_PALETTE.white} />}
                    </View>
                  )}
                </TouchableOpacity>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <ImageIcon size={48} color={colors.subtle} />
                <Text style={styles.emptyTitle}>{t.collab.albumEmptyPhotosTitle}</Text>
                <Text style={styles.emptySub}>{t.collab.albumEmptyPhotosDesc}</Text>
                <TouchableOpacity
                  style={[styles.createEmptyBtn, { backgroundColor: colors.primary }]}
                  onPress={handlePickAndUploadPhotos}
                >
                  <Plus size={16} color={colors.onPrimary} />
                  <Text style={[styles.createEmptyText, { color: colors.onPrimary }]}>
                    {t.collab.albumUploadNow}
                  </Text>
                </TouchableOpacity>
              </View>
            }
          />
        )}

        {isSelectionMode && (
          <PhotoSelectionBar
            bottom={bottomDockBottom}
            count={selectedAlbumPhotos.length}
            onSave={() => void saveSelectedAlbumPhotos()}
            onClose={exitAlbumSelection}
            saving={isSavingAlbumPhotos}
            selectAll={{
              run: selectAllAlbumPhotos,
              checked: areAllAlbumPhotosSelected,
              disabled: !filteredAlbumPhotos.length,
            }}
            remove={{
              run: handleBatchDeletePhotos,
              enabled: canDeleteAlbumSelection,
              busy: isBatchDeleting,
            }}
          />
        )}

        {/* 3-dot Album Menu (unified via MobileActionChoiceModal) */}
        <MobileActionChoiceModal
          visible={isMoreMenuOpen}
          onClose={() => setIsMoreMenuOpen(false)}
          title={selectedAlbum.albumTitle}
          confirmVariant="default"
          confirmLabel={t.common.confirm}
          cancelLabel={t.common.cancel}
          defaultSelectedId="rename"
          colors={colors}
          isDark={isDark}
          t={t}
          options={[
            {
              id: 'rename',
              title: t.collab.renameAlbumTitle || (getUiExt(locale).renameAlbum),
              description: getUiExt(locale).updateThisAlbumName,
              icon: Pencil,
            },
            {
              id: 'select',
              title: t.collab.selectAction || (getUiExt(locale).selectPhotos),
              description: getUiExt(locale).selectMultiplePhotosToManage,
              icon: CheckSquare,
            },
            {
              id: 'delete',
              title: t.collab.deleteAlbumTitle || (getUiExt(locale).deleteAlbum),
              description: getUiExt(locale).permanentlyRemoveThisAlbum,
              icon: Trash2,
              variant: 'danger',
            },
          ]}
          onConfirm={(selectedId) => {
            setIsMoreMenuOpen(false);
            if (selectedId === 'rename') {
              setRenameTitleDraft(selectedAlbum.albumTitle);
              setIsRenameModalOpen(true);
            } else if (selectedId === 'select') {
              setIsSelectionMode(true);
              setSelectedPhotoIds(new Set());
            } else if (selectedId === 'delete') {
              setIsConfirmingDeleteAlbum(true);
            }
          }}
        />

        {/* Rename Album Modal */}
        <Modal
          visible={isRenameModalOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setIsRenameModalOpen(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalBackdrop}
          >
            <View
              style={[
                styles.modalContent,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.hairline,
                  paddingBottom: Math.max(insets.bottom + 16, 20),
                },
              ]}
            >
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {t.collab.renameAlbumTitle || (getUiExt(locale).renameAlbum)}
                </Text>
                <TouchableOpacity
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  onPress={() => setIsRenameModalOpen(false)}
                >
                  <X size={20} color={colors.subtle} />
                </TouchableOpacity>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>{t.collab.albumNameRequiredLabel}</Text>
                <TextInput
                  style={[
                    styles.input,
                    { backgroundColor: colors.canvas, borderColor: colors.hairline, color: colors.text },
                  ]}
                  placeholder={t.collab.renameAlbumPlaceholder || (getUiExt(locale).enterAlbumName)}
                  placeholderTextColor={colors.subtle}
                  value={renameTitleDraft}
                  onChangeText={setRenameTitleDraft}
                  autoFocus
                />
              </View>

              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setIsRenameModalOpen(false)}
                >
                  <Text style={styles.cancelText}>{t.common.cancel}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.submitBtn, { backgroundColor: colors.primary }]}
                  onPress={handleConfirmRenameAlbum}
                  disabled={!renameTitleDraft.trim()}
                >
                  <Text style={[styles.submitText, { color: colors.onPrimary }]}>
                    {t.common.save}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* Filter Modal in Album (Split 2-Column Layout: Left Tabs + Right Content) */}
        <Modal
          visible={isAlbumFilterModalOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setIsAlbumFilterModalOpen(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setIsAlbumFilterModalOpen(false)}
            style={styles.filterModalBackdrop}
          >
            <TouchableOpacity
              activeOpacity={1}
              onPress={(e) => e.stopPropagation()}
              style={[
                styles.filterModalContent,
                {
                  backgroundColor: colors.surface,
                  padding: 0,
                  paddingBottom: Math.max(insets.bottom + 8, 16),
                  maxHeight: '90%',
                },
              ]}
            >
              {/* Header */}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: 16,
                  paddingTop: 16,
                  paddingBottom: 12,
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.hairline,
                }}
              >
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                  {t.common.filter || (getUiExt(locale).filter)}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  <TouchableOpacity onPress={handleResetAlbumFilters}>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.danger }}>
                      {t.collab.resetFilter || (getUiExt(locale).reset)}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setIsAlbumFilterModalOpen(false)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <X size={18} color={colors.subtle} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Split Body */}
              <View style={{ flexDirection: 'row', minHeight: 330, maxHeight: 420 }}>
                {/* Left Sidebar Tabs */}
                <View
                  style={{
                    width: 105,
                    backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : colors.canvas,
                    borderRightWidth: StyleSheet.hairlineWidth,
                    borderRightColor: colors.hairline,
                    paddingVertical: 8,
                  }}
                >
                  {[
                    {
                      key: 'date' as const,
                      label: t.collab.filterDateBtn || (getUiExt(locale).dateSent),
                      icon: Calendar,
                      hasFilter: Boolean(albumDraftFrom || albumDraftTo),
                    },
                    {
                      key: 'sender' as const,
                      label: t.collab.filterBySender || (getUiExt(locale).sender),
                      icon: User,
                      hasFilter: draftAlbumSenderId !== 'ALL',
                    },
                  ].map((tab) => {
                    const isActive = albumFilterTab === tab.key;
                    const IconComp = tab.icon;
                    return (
                      <TouchableOpacity
                        key={tab.key}
                        onPress={() => setAlbumFilterTab(tab.key)}
                        activeOpacity={0.7}
                        style={{
                          paddingVertical: 14,
                          paddingHorizontal: 10,
                          flexDirection: 'row',
                          alignItems: 'center',
                          backgroundColor: isActive ? colors.surface : 'transparent',
                          borderLeftWidth: 3,
                          borderLeftColor: isActive ? colors.primary : 'transparent',
                          gap: 7,
                        }}
                      >
                        <IconComp size={15} color={isActive ? colors.primary : colors.subtle} />
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: isActive ? '700' : '500',
                            color: isActive ? colors.primary : colors.text,
                            flex: 1,
                          }}
                          numberOfLines={1}
                        >
                          {tab.label}
                        </Text>
                        {tab.hasFilter && (
                          <View
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: 3,
                              backgroundColor: colors.primary,
                            }}
                          />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Right Content Pane */}
                <View style={{ flex: 1, paddingHorizontal: 12, paddingTop: 10 }}>
                  {albumFilterTab === 'date' && (
                    <ScrollView showsVerticalScrollIndicator={false}>
                      <Text style={[styles.filterSectionTitle, { color: colors.subtle, marginBottom: 8 }]}>
                        {t.collab.filterDateBtn}
                      </Text>
                      {renderCalendarPicker(
                        albumDraftFrom,
                        setAlbumDraftFrom,
                        albumDraftTo,
                        setAlbumDraftTo,
                        albumActiveDateField,
                        setAlbumActiveDateField,
                        albumPickerMonth,
                        setAlbumPickerMonth,
                      )}
                    </ScrollView>
                  )}

                  {albumFilterTab === 'sender' && (
                    <ScrollView showsVerticalScrollIndicator={false}>
                      <Text style={[styles.filterSectionTitle, { color: colors.subtle, marginBottom: 8 }]}>
                        {t.collab.filterBySender}
                      </Text>

                      {/* Search Sender */}
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          backgroundColor: colors.canvas,
                          borderRadius: 10,
                          borderWidth: StyleSheet.hairlineWidth,
                          borderColor: colors.hairline,
                          paddingHorizontal: 8,
                          height: 34,
                          marginBottom: 8,
                          gap: 6,
                        }}
                      >
                        <Search size={13} color={colors.subtle} />
                        <TextInput
                          value={albumSenderSearchQuery}
                          onChangeText={setAlbumSenderSearchQuery}
                          placeholder={t.collab.searchSendersPlaceholder}
                          placeholderTextColor={colors.subtle}
                          style={{ flex: 1, fontSize: 12, color: colors.text, paddingVertical: 0 }}
                        />
                      </View>

                      {/* ALL Option */}
                      <TouchableOpacity
                        onPress={() => setDraftAlbumSenderId('ALL')}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingVertical: 10,
                          paddingHorizontal: 4,
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: colors.hairline,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 13,
                            fontWeight: draftAlbumSenderId === 'ALL' ? '700' : '500',
                            color: draftAlbumSenderId === 'ALL' ? colors.primary : colors.text,
                          }}
                        >
                          {t.collab.filterAllSenders}
                        </Text>
                        {draftAlbumSenderId === 'ALL' && <Check size={16} color={colors.primary} />}
                      </TouchableOpacity>

                      {/* Sender list */}
                      {albumSenders
                        .filter((s) => s.name.toLowerCase().includes(albumSenderSearchQuery.trim().toLowerCase()))
                        .map((sender) => {
                          const isSelected = draftAlbumSenderId === sender.id;
                          return (
                            <TouchableOpacity
                              key={sender.id}
                              onPress={() => setDraftAlbumSenderId(sender.id)}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                paddingVertical: 10,
                                paddingHorizontal: 4,
                                borderBottomWidth: StyleSheet.hairlineWidth,
                                borderBottomColor: colors.hairline,
                              }}
                            >
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                                <Avatar name={sender.name} src={sender.avatarUrl} size={26} />
                                <Text
                                  style={{
                                    fontSize: 13,
                                    fontWeight: isSelected ? '700' : '500',
                                    color: isSelected ? colors.primary : colors.text,
                                    flex: 1,
                                  }}
                                  numberOfLines={1}
                                >
                                  {sender.name}
                                </Text>
                              </View>
                              {isSelected && <Check size={16} color={colors.primary} />}
                            </TouchableOpacity>
                          );
                        })}
                    </ScrollView>
                  )}
                </View>
              </View>

              {/* Footer Apply Button */}
              <View
                style={{
                  paddingHorizontal: 16,
                  paddingTop: 12,
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: colors.hairline,
                }}
              >
                <TouchableOpacity
                  style={[styles.applyFilterBtn, { backgroundColor: colors.primary, marginTop: 0 }]}
                  onPress={handleApplyAlbumFilters}
                >
                  <Text style={[styles.applyFilterText, { color: colors.onPrimary }]}>
                    {t.collab.applyFilter || (getUiExt(locale).apply)}
                  </Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        {selectedPhoto && (
          <PhotoGalleryPreview
            photos={filteredAlbumPhotos}
            selected={selectedPhoto}
            onSelect={(photo) => setSelectedPhotoId(photo.id)}
            onClose={closePhoto}
            onHide={() => confirmHideItem(selectedPhoto, closePhoto)}
            onRecall={accountId && (selectedPhoto.uploader?.userId || selectedPhoto.uploader?.user?.id) === accountId
              ? () => confirmRecallAlbumPhoto(selectedPhoto)
              : undefined}
          />
        )}
      </View>
    );
  }

  const gridScope = activeTab === 'media' && !hubUnavailable
    ? JSON.stringify([hubAccessScope, hubParameters])
    : null;
  gridScopeRef.current = gridScope;
  gridHiddenIds.current = hiddenIds;
  const gridNextCursor = hubPages?.pages.at(-1)?.nextCursor;
  const gridIsPaused = Boolean(gridNextCursor && gridManualLoad?.scope === gridScope
    && gridManualLoad?.cursor === gridNextCursor);

  const loadMediaGrid = async (manual = false) => {
    if (!gridScope || !gridNextCursor || isLoadingHub || isFetchingNextPage
      || (!manual && (gridIsPaused || isFetchNextPageError))) return;
    const previous = gridRequest.current;
    if (previous?.scope === gridScope && (previous.pending || previous.cursor === gridNextCursor)) return;

    const request = { scope: gridScope, cursor: gridNextCursor, pending: true };
    gridRequest.current = request;
    if (manual) setGridManualLoad(null);
    const queryKey = [...CIRCLE_KEYS.mediaHub(circleId), accountId, hubParameters];
    const visibleBefore = new Set(filteredMediaItems.map(({ id }) => id));
    try {
      const pausedCursor = await loadVisibleMediaHubPages(gridNextCursor, async (cursor) => {
        if (gridScopeRef.current !== gridScope) return null;
        const current = hubCache.getQueryData<{ pages: MediaHubPage[] }>(queryKey);
        if (current?.pages.at(-1)?.nextCursor !== cursor) return null;

        request.cursor = cursor;
        const result = await fetchNextPage({ cancelRefetch: false });
        if (gridScopeRef.current !== gridScope) return null;
        if (result.isError || !result.data || result.data.pageParams.at(-1) !== cursor) {
          gridRequest.current = null;
          return null;
        }
        const page = result.data.pages.at(-1);
        if (!page) return null;
        const hidden = gridHiddenIds.current;
        return {
          nextCursor: page.nextCursor,
          addedVisibleItem: page.media.some((item) => !visibleBefore.has(item.id)
            && !hidden.has(item.id) && !(item.messageId && hidden.has(item.messageId))),
        };
      });
      if (pausedCursor && gridScopeRef.current === gridScope) {
        setGridManualLoad({ scope: gridScope, cursor: pausedCursor });
      }
    } finally {
      request.pending = false;
    }
  };

  const loadMoreHub = !hubUnavailable && (hasNextPage || isFetchNextPageError) ? (
    <TouchableOpacity accessibilityRole="button" disabled={isFetchingNextPage}
      onPress={() => void fetchNextPage()} style={styles.hubStateAction}>
      <Text style={{ color: colors.primary }}>
        {isFetchingNextPage ? t.common.loading : isFetchNextPageError ? t.common.retry : t.collab.mediaHubLoadMore}
      </Text>
    </TouchableOpacity>
  ) : null;
  const hubLoadError = (
    <View style={styles.emptyContainer} accessibilityRole="alert">
      <Text style={styles.emptyTitle}>{t.collab.mediaHubLoadError}</Text>
      <TouchableOpacity accessibilityRole="button" onPress={retryMediaHub} style={styles.hubStateAction}>
        <Text style={{ color: colors.primary }}>{t.common.retry}</Text>
      </TouchableOpacity>
    </View>
  );

  // =========================================================================
  // VIEW: ALBUMS & MEDIA HUB LIST
  // =========================================================================
  return (
    <View ref={hubViewportRef} collapsable={false} style={[styles.container, { backgroundColor: colors.canvas }]}>
      {renderNoticeBanner()}

      {/* Pinned Top Header Row in Media Hub */}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          top: topHeaderTop,
          left: 14,
          right: 14,
          zIndex: 40,
          gap: 8,
        }}
      >
        <MobileUtilityHeader
          title={
            activeTab === 'media'
              ? t.collab.tabMedia
              : activeTab === 'links'
              ? t.collab.tabLinks
              : t.collab.tabFiles
          }
          position="relative"
          onBack={() => onBack?.()}
        >
          {/* TAB MEDIA: ScanSearch Icon */}
          {activeTab === 'media' && (
            <MobileUtilityIconButton
              onPress={handleImageSearch}
              accessibilityLabel={t.collab.imageSearchBtn}
            >
              <ScanSearch size={16} color={colors.primary} />
            </MobileUtilityIconButton>
          )}

          {/* TAB LINKS & FILES: Search Icon (khi nào ấn mới mở rộng ra) */}
          {(activeTab === 'links' || activeTab === 'files') && (
            <MobileUtilityIconButton
              onPress={() => {
                setIsHubSearchOpen((prev) => !prev);
                if (isHubSearchOpen) setSearchQuery('');
              }}
              selected={Boolean(isHubSearchOpen || searchQuery)}
              accessibilityLabel={t.common.searchPlaceholder}
            >
              <Search
                size={15}
                color={isHubSearchOpen || searchQuery ? colors.onPrimary : colors.text}
              />
            </MobileUtilityIconButton>
          )}

          {/* Filter Button (GOM TẤT CẢ CHỖ LỌC VÀO 1 NÚT LỌC DUY NHẤT) */}
          <MobileUtilityIconButton
            onPress={handleOpenUnifiedFilterModal}
            selected={hasActiveFilters}
            accessibilityLabel={t.collab.filterBySender}
          >
            <Filter size={15} color={hasActiveFilters ? colors.onPrimary : colors.text} />
          </MobileUtilityIconButton>
        </MobileUtilityHeader>

        {/* Row 2: Expandable Search Bar in Media Hub (khi nào ấn vào icon tìm kiếm mới mở rộng ra) */}
        {(activeTab === 'links' || activeTab === 'files') && isHubSearchOpen && (
          <MobileSearchInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            label={activeTab === 'links' ? t.collab.searchLinksPlaceholder : t.collab.searchFilesPlaceholder}
            placeholder={activeTab === 'links' ? t.collab.searchLinksPlaceholder : t.collab.searchFilesPlaceholder}
            clearLabel={t.common.clear}
            autoFocus
          />
        )}
      </View>

      {/* Main Content Area */}
      <View style={{ flex: 1 }}>
        {/* ===================================================================== */}
        {/* TAB 1: FILE PHƯƠNG TIỆN (ALBUM CUỘN NGANG + TẤT CẢ FILE CỘT DỌC)      */}
        {/* ===================================================================== */}
        {activeTab === 'media' && (
          <FlatList
            ref={hubMediaListRef}
            data={hubUnavailable ? [] : filteredMediaItems}
            keyExtractor={(item) => item.id}
            extraData={hubSelection}
            numColumns={3}
            initialNumToRender={9}
            maxToRenderPerBatch={6}
            windowSize={5}
            removeClippedSubviews={Platform.OS !== 'web'}
            showsVerticalScrollIndicator={false}
            columnWrapperStyle={styles.hubMediaRow}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingTop: topHeaderTop + 48, paddingBottom: bottomDockBottom + (hubSelection ? 112 : 56) },
            ]}
            onEndReachedThreshold={0.5}
            onEndReached={() => void loadMediaGrid()}
            ListHeaderComponent={
              <View onLayout={({ nativeEvent }) => { hubMediaHeaderHeight.current = nativeEvent.layout.height; }}>
                {/* Section 1: Album (Cuộn ngang) */}
                <View style={{ marginBottom: 20 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <FolderOpen size={16} color={colors.primary} />
                      <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                        {t.collab.subtabAlbums}
                      </Text>
                      <View style={{ backgroundColor: colors.wash, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 }}>
                        <Text style={{ fontSize: 11, fontWeight: '600', color: colors.subtle }}>
                          {filteredAlbums.length}
                        </Text>
                      </View>
                      {/* Dấu cộng tạo album bên cạnh chữ Album */}
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => {
                          setFormError(null);
                          setIsCreateModalOpen(true);
                        }}
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: 13,
                          backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginLeft: 4,
                        }}
                        accessibilityLabel={t.collab.createAlbum}
                      >
                        <Plus size={14} color={colors.primary} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Horizontal Scroll for Albums */}
                  {isLoading ? (
                    <ActivityIndicator size="small" color={colors.sage} style={{ marginVertical: 20 }} />
                  ) : (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 10, paddingVertical: 4 }}
                    >
                      {filteredAlbums.length === 0 && (
                        <TouchableOpacity
                          activeOpacity={0.75}
                          onPress={() => {
                            setFormError(null);
                            setIsCreateModalOpen(true);
                          }}
                          style={{
                            width: 110,
                            height: 120,
                            borderRadius: 14,
                            borderWidth: 1.5,
                            borderStyle: 'dashed',
                            borderColor: colors.hairline,
                            backgroundColor: colors.wash,
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            padding: 8,
                          }}
                        >
                          <View
                            style={{
                              width: 32,
                              height: 32,
                              borderRadius: 16,
                              backgroundColor: colors.surface,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Plus size={16} color={colors.primary} />
                          </View>
                          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.text, textAlign: 'center' }}>
                            {t.collab.createAlbum}
                          </Text>
                        </TouchableOpacity>
                      )}

                      {filteredAlbums.map((album) => {
                        const coverUrl = album.photos?.[0]?.fileUrl;
                        const photoCount = album._count?.photos || album.photos?.length || 0;
                        return (
                          <TouchableOpacity
                            key={album.id}
                            activeOpacity={0.85}
                            onPress={() => loadAlbumDetail(album.id)}
                            style={{
                              width: 140,
                              height: 120,
                              borderRadius: 14,
                              overflow: 'hidden',
                              backgroundColor: colors.surface,
                              borderWidth: 1,
                              borderColor: colors.hairline,
                              shadowColor: '#000',
                              shadowOffset: { width: 0, height: 2 },
                              shadowOpacity: isDark ? 0.25 : 0.08,
                              shadowRadius: 4,
                              elevation: 2,
                            }}
                          >
                            <View style={{ flex: 1, backgroundColor: colors.wash }}>
                              {coverUrl ? (
                                <Image
                                  source={{ uri: buildImageKitThumbnailUrl(coverUrl, 'grid'), cache: 'force-cache' }}
                                  style={{ width: '100%', height: '100%' }}
                                  resizeMode="cover"
                                />
                              ) : (
                                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                                  <FolderOpen size={28} color={colors.subtle} />
                                </View>
                              )}
                              <View
                                style={{
                                  position: 'absolute',
                                  top: 6,
                                  right: 6,
                                  backgroundColor: 'rgba(0,0,0,0.6)',
                                  paddingHorizontal: 6,
                                  paddingVertical: 2,
                                  borderRadius: 6,
                                }}
                              >
                                <Text style={{ color: MOBILE_PALETTE.white, fontSize: 9, fontWeight: '700' }}>
                                  {photoCount}
                                </Text>
                              </View>
                            </View>
                            <View style={{ padding: 8, backgroundColor: colors.surface }}>
                              <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                                {album.albumTitle}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  )}
                </View>

                {/* Section 2: Tất cả file phương tiện */}
                <View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
                    <ImageIcon size={16} color={colors.primary} />
                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                      {t.collab.subtabAllMedia}
                    </Text>
                    <View style={{ backgroundColor: colors.wash, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 }}>
                      <Text style={{ fontSize: 11, fontWeight: '600', color: colors.subtle }}>
                        {filteredMediaItems.length}
                      </Text>
                    </View>
                  </View>

                </View>
              </View>
            }
            ListEmptyComponent={
              isLoadingHub ? (
                <ActivityIndicator size="small" color={colors.sage} style={{ marginVertical: 30 }} />
              ) : hubUnavailable ? hubLoadError : (
                <View style={[styles.emptyContainer, { paddingVertical: 40 }]}>
                  <ImageIcon size={44} color={colors.subtle} />
                  <Text style={styles.emptyTitle}>{(hasUnfilteredHubItems ? t.collab.mediaHubNoResults : t.collab.emptyAllMediaTitle)}</Text>
                  <Text style={styles.emptySub}>{!hasUnfilteredHubItems && t.collab.emptyAllMediaDesc}</Text>
                </View>
              )
            }
            ListFooterComponent={hubUnavailable ? undefined : isFetchingNextPage ? (
              <ActivityIndicator style={styles.hubPageSpinner} accessibilityRole="progressbar" color={colors.primary} />
            ) : isFetchNextPageError ? (
              <View style={styles.hubPageError}>
                <Text accessibilityRole="alert" style={{ color: colors.text }}>{t.collab.mediaHubLoadError}</Text>
                <TouchableOpacity accessibilityRole="button" style={styles.hubStateAction}
                  onPress={() => void loadMediaGrid(true)}>
                  <Text style={{ color: colors.primary }}>{t.common.retry}</Text>
                </TouchableOpacity>
              </View>
            ) : gridIsPaused ? (
              <TouchableOpacity accessibilityRole="button" style={styles.hubStateAction}
                onPress={() => void loadMediaGrid(true)}>
                <Text style={{ color: colors.primary }}>{t.collab.mediaHubLoadMore}</Text>
              </TouchableOpacity>
            ) : undefined}
            renderItem={({ item, index }) => {
              const isVideo = (item.mediaKind || mediaHubKind(item.fileName, item.fileUrl)) === 'video';
              const selected = hubSelection?.has(item.id) ?? false;
              const uploader = item.uploader?.user?.profile;
              const uploaderName = uploader?.displayName || t.collab.memberDefault;

              return (
                <TouchableOpacity
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel={isVideo
                    ? t.collab.mediaHubPlayVideo
                    : item.caption || t.collab.albumUploadedBy.replace('{name}', uploaderName)}
                  accessibilityState={{ selected }}
                  onLongPress={() => {
                    if (!hubSelection) toggleHubPhoto(item.id);
                  }}
                  onPress={() => {
                    if (hubSelection) {
                      toggleHubPhoto(item.id);
                    } else {
                      hubPreviewStartIndex.current = index;
                      setSelectedHubPhotoId(item.id);
                    }
                  }}
                  style={[styles.hubMediaTile, { width: photoSize, height: photoSize, backgroundColor: colors.wash }]}
                >
                  {isVideo ? (
                    <View pointerEvents="none" style={styles.hubPlayIcon}>
                      <Play size={22} color={colors.text} />
                    </View>
                  ) : mediaHubExtension(item.fileName, item.fileUrl) === 'SVG' ? (
                    <SvgUri
                      uri={item.fileUrl}
                      width={photoSize}
                      height={photoSize}
                      preserveAspectRatio="xMidYMid slice"
                    />
                  ) : (
                    <Image
                      source={{ uri: buildImageKitThumbnailUrl(item.fileUrl, 'grid'), cache: 'force-cache' }}
                      style={previewStyles.photoImage}
                      resizeMode="cover"
                    />
                  )}
                  <MediaUploaderAvatar name={uploaderName} uri={uploader?.avatarUrl} />
                  {hubSelection && (
                    <View style={[
                      styles.selectCheckbox,
                      { backgroundColor: selected ? colors.primary : colors.surface, borderColor: colors.hairline },
                    ]}>
                      {selected && <Check size={12} color={colors.onPrimary} />}
                    </View>
                  )}
                </TouchableOpacity>
              );
            }}
          />
        )}

        {(activeTab === 'links' || activeTab === 'files') && (
          <FlatList<HubListItem>
            key={activeTab}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.scrollContent,
              {
                paddingTop: topHeaderTop + (isHubSearchOpen ? 92 : 48),
                paddingBottom: bottomDockBottom + 56,
              },
            ]}
            data={isLoadingHub ? [] : activeTab === 'links' ? filteredLinkItems : filteredFileItems}
            keyExtractor={(item) => item.id}
            ItemSeparatorComponent={() => <View style={[styles.hubDivider, { backgroundColor: colors.hairline }]} />}
            ListFooterComponent={loadMoreHub ?? undefined}
            ListEmptyComponent={isLoadingHub ? (
              <ActivityIndicator size="small" color={colors.sage} style={{ marginVertical: 40 }} />
            ) : hubUnavailable ? hubLoadError : (
              <View style={[styles.emptyContainer, styles.hubEmpty, { borderColor: colors.hairline, backgroundColor: colors.surface }]}>
                {activeTab === 'links' ? <Link2 size={40} color={colors.subtle} /> : <FileText size={40} color={colors.subtle} />}
                <Text style={styles.emptyTitle}>{activeTab === 'links' ? (hasUnfilteredHubItems ? t.collab.mediaHubNoResults : t.collab.emptyLinksTitle) : (hasUnfilteredHubItems ? t.collab.mediaHubNoResults : t.collab.emptyFilesTitle)}</Text>
                <Text style={styles.emptySub}>{activeTab === 'links' ? !hasUnfilteredHubItems && t.collab.emptyLinksDesc : !hasUnfilteredHubItems && t.collab.emptyFilesDesc}</Text>
              </View>
            )}
            renderItem={({ item }) => {
              const isLink = 'url' in item;
              const extension = isLink ? '' : (item.extension || 'FILE').toUpperCase();
              const extensionColor = fileExtensionColor(extension, colors);
              return (
                <View style={styles.hubRow}>
                  <TouchableOpacity
                    accessibilityRole={isLink ? 'link' : 'button'}
                    onPress={() => isLink ? openHubLink(item.url) : setSelectedHubFileId(item.id)}
                    style={styles.hubRowMain}
                  >
                    {isLink ? (
                      <View style={[styles.linkIconCircle, { backgroundColor: colors.wash }]}>
                        <Globe size={16} color={colors.primary} />
                      </View>
                    ) : (
                      <View style={[styles.fileExtBadge, { backgroundColor: colors.wash, borderColor: extensionColor }]}>
                        <Text numberOfLines={1} style={{ fontSize: 10, fontWeight: '800', color: extensionColor }}>{extension}</Text>
                      </View>
                    )}
                    <View style={styles.hubRowDetails}>
                      <Text numberOfLines={1} style={[styles.linkDomain, { color: colors.text }]}>
                        {isLink ? item.domain : item.fileName || t.chat.attachDocument}
                      </Text>
                      <Text numberOfLines={1} style={[styles.linkUrl, { color: colors.subtle }]}>
                        {isLink ? item.url : formatFileSize(item.fileSize ?? undefined)}
                      </Text>
                    </View>
                    {width >= 768 && (
                      <Text numberOfLines={1} style={[styles.hubRowSender, { color: colors.subtle }]}>
                        {item.sender?.user?.profile?.displayName || t.collab.memberDefault} · {new Date(item.sentAt).toLocaleDateString(dateLocale)}
                      </Text>
                    )}
                  </TouchableOpacity>
                  <HubRowMenuButton
                    expanded={hubMenu?.item.id === item.id}
                    onOpen={(anchor) => openHubMenu(item, anchor)}
                    style={styles.linkActionBtn}
                  />
                </View>
              );
            }}
          />
        )}
      </View>

      {activeTab === 'media' && hubSelection && (
        <PhotoSelectionBar
          bottom={bottomDockBottom + 56}
          count={hubSelection.size}
          onSave={() => void saveSelectedHubPhotos()}
          onClose={() => setHubSelection(null)}
          saving={isSavingHubPhotos}
        />
      )}

      {/* ======================================================================= */}
      {/* THANH CHUYỂN TAB NỔI DƯỚI ĐÁY (BOTTOM DOCK: MEDIA, LINKS, FILES)       */}
      {/* ======================================================================= */}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          bottom: bottomDockBottom,
          left: 0,
          right: 0,
          alignItems: 'center',
          zIndex: 40,
        }}
      >
        <MobilePillGroup
          style={{
            alignSelf: 'center',
            shadowColor: colors.scrim,
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: isDark ? 0.35 : 0.12,
            shadowRadius: 10,
            elevation: 6,
          }}
        >
          <MobilePillSegment
            active={activeTab === 'media'}
            onPress={() => setActiveTab('media')}
            accessibilityLabel={t.collab.tabMedia}
          >
            <ImageIcon size={14} color={activeTab === 'media' ? colors.onPrimary : colors.subtle} />
            {t.collab.tabMedia}
          </MobilePillSegment>

          <MobilePillSegment
            active={activeTab === 'links'}
            onPress={() => setActiveTab('links')}
            accessibilityLabel={t.collab.tabLinks}
          >
            <Link2 size={14} color={activeTab === 'links' ? colors.onPrimary : colors.subtle} />
            {t.collab.tabLinks}
          </MobilePillSegment>

          <MobilePillSegment
            active={activeTab === 'files'}
            onPress={() => setActiveTab('files')}
            accessibilityLabel={t.collab.tabFiles}
          >
            <FileText size={14} color={activeTab === 'files' ? colors.onPrimary : colors.subtle} />
            {t.collab.tabFiles}
          </MobilePillSegment>
        </MobilePillGroup>
      </View>

      {/* ======================================================================= */}
      {/* UNIFIED FILTER MODAL IN MEDIA HUB (SPLIT LAYOUT: TABS LEFT + CONTENT RIGHT) */}
      {/* ======================================================================= */}
      <Modal
        visible={isUnifiedFilterModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsUnifiedFilterModalOpen(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setIsUnifiedFilterModalOpen(false)}
          style={styles.filterModalBackdrop}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
            style={[
              styles.filterModalContent,
              {
                backgroundColor: colors.surface,
                padding: 0,
                paddingBottom: Math.max(insets.bottom + 8, 16),
                maxHeight: '90%',
              },
            ]}
          >
            {/* Header */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 16,
                paddingTop: 16,
                paddingBottom: 12,
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: colors.hairline,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {t.common.filter || (getUiExt(locale).filter)}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <TouchableOpacity onPress={handleResetUnifiedFilters}>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.danger }}>
                    {t.collab.resetFilter || (getUiExt(locale).reset)}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setIsUnifiedFilterModalOpen(false)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <X size={18} color={colors.subtle} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Split Body */}
            <View style={{ flexDirection: 'row', minHeight: 330, maxHeight: 420 }}>
              {/* Left Sidebar Tabs */}
              <View
                style={{
                  width: 105,
                  backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : colors.canvas,
                  borderRightWidth: StyleSheet.hairlineWidth,
                  borderRightColor: colors.hairline,
                  paddingVertical: 8,
                }}
              >
                {[
                  {
                    key: 'date' as const,
                    label: t.collab.filterDateBtn || (getUiExt(locale).dateSent),
                    icon: Calendar,
                    hasFilter: Boolean(draftFrom || draftTo),
                  },
                  {
                    key: 'sender' as const,
                    label: t.collab.filterBySender || (getUiExt(locale).sender),
                    icon: User,
                    hasFilter: draftSenderId !== 'ALL',
                  },
                  ...(activeTab === 'files'
                    ? [
                        {
                          key: 'fileType' as const,
                          label: t.collab.filterFileType || (getUiExt(locale).fileType),
                          icon: FileText,
                          hasFilter: draftFileType !== 'ALL',
                        },
                      ]
                    : []),
                ].map((tab) => {
                  const isActive = unifiedFilterTab === tab.key;
                  const IconComp = tab.icon;
                  return (
                    <TouchableOpacity
                      key={tab.key}
                      onPress={() => setUnifiedFilterTab(tab.key)}
                      activeOpacity={0.7}
                      style={{
                        paddingVertical: 14,
                        paddingHorizontal: 10,
                        flexDirection: 'row',
                        alignItems: 'center',
                        backgroundColor: isActive ? colors.surface : 'transparent',
                        borderLeftWidth: 3,
                        borderLeftColor: isActive ? colors.primary : 'transparent',
                        gap: 7,
                      }}
                    >
                      <IconComp size={15} color={isActive ? colors.primary : colors.subtle} />
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: isActive ? '700' : '500',
                          color: isActive ? colors.primary : colors.text,
                          flex: 1,
                        }}
                        numberOfLines={1}
                      >
                        {tab.label}
                      </Text>
                      {tab.hasFilter && (
                        <View
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: 3,
                            backgroundColor: colors.primary,
                          }}
                        />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Right Content Pane */}
              <View style={{ flex: 1, paddingHorizontal: 12, paddingTop: 10 }}>
                {unifiedFilterTab === 'date' && (
                  <ScrollView showsVerticalScrollIndicator={false}>
                    <Text style={[styles.filterSectionTitle, { color: colors.subtle, marginBottom: 8 }]}>
                      {t.collab.filterDateBtn}
                    </Text>
                    {renderCalendarPicker(
                      draftFrom,
                      setDraftFrom,
                      draftTo,
                      setDraftTo,
                      activeDateField,
                      setActiveDateField,
                      pickerMonth,
                      setPickerMonth,
                    )}
                  </ScrollView>
                )}

                {unifiedFilterTab === 'sender' && (
                  <ScrollView showsVerticalScrollIndicator={false}>
                    <Text style={[styles.filterSectionTitle, { color: colors.subtle, marginBottom: 8 }]}>
                      {t.collab.filterBySender}
                    </Text>

                    {/* Search Sender */}
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        backgroundColor: colors.canvas,
                        borderRadius: 10,
                        borderWidth: StyleSheet.hairlineWidth,
                        borderColor: colors.hairline,
                        paddingHorizontal: 8,
                        height: 34,
                        marginBottom: 8,
                        gap: 6,
                      }}
                    >
                      <Search size={13} color={colors.subtle} />
                      <TextInput
                        value={senderSearchQuery}
                        onChangeText={setSenderSearchQuery}
                        placeholder={t.collab.searchSendersPlaceholder}
                        placeholderTextColor={colors.subtle}
                        style={{ flex: 1, fontSize: 12, color: colors.text, paddingVertical: 0 }}
                      />
                    </View>

                    {/* ALL Option */}
                    <TouchableOpacity
                      onPress={() => setDraftSenderId('ALL')}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingVertical: 10,
                        paddingHorizontal: 4,
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: colors.hairline,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: draftSenderId === 'ALL' ? '700' : '500',
                          color: draftSenderId === 'ALL' ? colors.primary : colors.text,
                        }}
                      >
                        {t.collab.filterAllSenders}
                      </Text>
                      {draftSenderId === 'ALL' && <Check size={16} color={colors.primary} />}
                    </TouchableOpacity>

                    {/* Sender list */}
                    {uniqueSenders
                      .filter((s) => s.name.toLowerCase().includes(senderSearchQuery.trim().toLowerCase()))
                      .map((sender) => {
                        const isSelected = draftSenderId === sender.id;
                        return (
                          <TouchableOpacity
                            key={sender.id}
                            onPress={() => setDraftSenderId(sender.id)}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              paddingVertical: 10,
                              paddingHorizontal: 4,
                              borderBottomWidth: StyleSheet.hairlineWidth,
                              borderBottomColor: colors.hairline,
                            }}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                              <Avatar name={sender.name} src={sender.avatarUrl} size={26} />
                              <Text
                                style={{
                                  fontSize: 13,
                                  fontWeight: isSelected ? '700' : '500',
                                  color: isSelected ? colors.primary : colors.text,
                                  flex: 1,
                                }}
                                numberOfLines={1}
                              >
                                {sender.name}
                              </Text>
                            </View>
                            {isSelected && <Check size={16} color={colors.primary} />}
                          </TouchableOpacity>
                        );
                      })}
                  </ScrollView>
                )}

                {unifiedFilterTab === 'fileType' && activeTab === 'files' && (
                  <ScrollView showsVerticalScrollIndicator={false}>
                    <Text style={[styles.filterSectionTitle, { color: colors.subtle, marginBottom: 8 }]}>
                      {t.collab.filterFileType}
                    </Text>
                    <View style={{ gap: 4 }}>
                      {[
                        { key: 'ALL', label: t.collab.filterAllTypes },
                        { key: 'PDF', label: t.collab.fileTypePdf },
                        { key: 'WORD', label: t.collab.fileTypeWord },
                        { key: 'EXCEL', label: t.collab.fileTypeExcel },
                        { key: 'CANVA', label: t.collab.fileTypeCanva },
                        { key: 'ARCHIVES', label: t.collab.fileTypeArchives },
                        { key: 'OTHER', label: t.collab.fileTypeOther },
                      ].map((ft) => {
                        const isSelected = draftFileType === ft.key;
                        return (
                          <TouchableOpacity
                            key={ft.key}
                            onPress={() => setDraftFileType(ft.key as any)}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              paddingVertical: 10,
                              paddingHorizontal: 8,
                              borderRadius: 8,
                              backgroundColor: isSelected
                                ? isDark
                                  ? 'rgba(13,148,136,0.15)'
                                  : 'rgba(13,148,136,0.08)'
                                : 'transparent',
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 13,
                                fontWeight: isSelected ? '700' : '500',
                                color: isSelected ? colors.primary : colors.text,
                              }}
                            >
                              {ft.label}
                            </Text>
                            {isSelected && <Check size={16} color={colors.primary} />}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </ScrollView>
                )}
              </View>
            </View>

            {/* Footer Apply Button */}
            <View
              style={{
                paddingHorizontal: 16,
                paddingTop: 12,
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: colors.hairline,
              }}
            >
              <TouchableOpacity
                style={[styles.applyFilterBtn, { backgroundColor: colors.primary, marginTop: 0 }]}
                onPress={handleApplyUnifiedFilters}
              >
                <Text style={[styles.applyFilterText, { color: colors.onPrimary }]}>
                  {t.collab.applyFilter || (getUiExt(locale).apply)}
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Create Album Modal (reuses MobileUtilitySheetModal for Create Event fade+slide animation) */}
      <MobileUtilitySheetModal
        visible={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        heightPreset="auto"
        hideNavBar
        scrollable={false}
      >
        <View
          style={[
            styles.modalContent,
            {
              backgroundColor: colors.surface,
              borderColor: colors.hairline,
              paddingBottom: Math.max(insets.bottom + 16, 20),
            },
          ]}
        >
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>{t.collab.albumCreateModalTitle}</Text>
            <TouchableOpacity
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={() => setIsCreateModalOpen(false)}
              accessibilityLabel={t.common.close}
            >
              <X size={20} color={colors.subtle} />
            </TouchableOpacity>
          </View>

          {formError && (
            <View style={styles.formErrorBox}>
              <Text style={styles.formErrorText}>{formError}</Text>
            </View>
          )}

          <View style={styles.formGroup}>
            <Text style={styles.label}>{t.collab.albumNameRequiredLabel}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.canvas, borderColor: colors.hairline, color: colors.text }]}
              placeholder={t.collab.albumNameExample}
              placeholderTextColor={colors.subtle}
              value={albumTitle}
              onChangeText={(txt) => {
                setAlbumTitle(txt);
                if (formError) setFormError(null);
              }}
            />
          </View>

          <View style={styles.modalButtons}>
            <TouchableOpacity
              style={styles.cancelBtn}
              disabled={isCreating}
              onPress={() => setIsCreateModalOpen(false)}
            >
              <Text style={styles.cancelText}>{t.common.cancel}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: colors.primary }]}
              disabled={isCreating}
              onPress={handleCreateAlbum}
            >
              {isCreating ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <Text style={[styles.submitText, { color: colors.onPrimary }]}>
                  {t.collab.albumCreateSubmit}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </MobileUtilitySheetModal>

      {hubMenu && !hubUnavailable && (() => {
        const { anchor } = hubMenu;
        const item = [...filteredLinkItems, ...filteredFileItems].find((entry) => entry.id === hubMenu.item.id);
        if (!item) return null;
        const isLink = 'url' in item;
        const messageId = item.messageId;
        const senderId = item.sender?.userId || item.sender?.user?.id;
        const actions = [
          ...(isLink ? [{ label: t.collab.copyLinkAction, icon: Copy, run: () => {
            void handleCopyLink(item.url).catch(() => showNotice(t.common.error, 'error'));
          } }] : []),
          ...(messageId && onViewSource ? [{ label: t.collab.actionViewOriginalMessage, icon: MessageSquare,
            run: () => onViewSource(messageId, item.channelId) }] : []),
          ...(!isLink ? [{ label: t.collab.actionSaveToDevice, icon: Download, run: () => {
            void savePreviewFile(item.fileUrl, item.fileName || t.chat.attachDocument)
              .catch(() => showNotice(t.chat.fileLoadError, 'error'));
          } }] : []),
          { label: t.collab.actionDeleteForMe, icon: EyeOff, run: () => confirmHideItem(item) },
          ...(messageId && accountId && senderId === accountId
            ? [{ label: t.collab.actionRecall, icon: Trash2, run: () => confirmRecallItem(messageId), destructive: true }]
            : []),
        ];

        return <HubActionMenu actions={actions} anchor={anchor} onClose={() => setHubMenu(null)} />;
      })()}

      {selectedHubFile && (() => {
        const index = filteredFileItems.findIndex((item) => item.id === selectedHubFile.id);
        const previous = index > 0 ? filteredFileItems[index - 1] : undefined;
        const next = index >= 0 ? filteredFileItems[index + 1] : undefined;
        const sender = selectedHubFile.sender?.user?.profile;
        const senderName = sender?.displayName || t.collab.memberDefault;
        const name = selectedHubFile.fileName || t.chat.attachDocument;
        return (
          <AlbumMediaPreview
            visible
            layout="contained"
            itemId={selectedHubFile.id}
            onClose={() => setSelectedHubFileId(null)}
            onHide={() => confirmHideItem(selectedHubFile, () => setSelectedHubFileId(null))}
            onViewSource={selectedHubFile.messageId && onViewSource ? () => {
              setSelectedHubFileId(null);
              onViewSource(selectedHubFile.messageId!, selectedHubFile.channelId);
            } : undefined}
            onRecall={selectedHubFile.messageId && accountId
              && (selectedHubFile.sender?.userId || selectedHubFile.sender?.user?.id) === accountId
              ? () => confirmRecallItem(selectedHubFile.messageId!)
              : undefined}
            source={{ kind: 'file', name, uri: selectedHubFile.fileUrl }}
            header={<PreviewSender name={senderName} avatar={sender?.avatarUrl} date={formatUploadDate(selectedHubFile.sentAt, dateLocale)} />}
            footer={
              <View style={styles.hubPreviewFooter}>
                <Text style={previewStyles.photoCaption}>{name}</Text>
                <Text style={previewStyles.photoCaption}>{formatFileSize(selectedHubFile.fileSize ?? undefined)}</Text>
              </View>
            }
            onPrevious={previous && (() => setSelectedHubFileId(previous.id))}
            onNext={next && (() => setSelectedHubFileId(next.id))}
          />
        );
      })()}

      {selectedHubPhoto && (
        <PhotoGalleryPreview
          photos={filteredMediaItems}
          selected={selectedHubPhoto}
          onSelect={(photo) => setSelectedHubPhotoId(photo.id)}
          onClose={closeHubPhoto}
          onHide={() => confirmHideItem(selectedHubPhoto, () => setSelectedHubPhotoId(null))}
          onViewSource={selectedHubPhoto.messageId && onViewSource ? () => {
            setSelectedHubPhotoId(null);
            onViewSource(selectedHubPhoto.messageId!, selectedHubPhoto.channelId);
          } : undefined}
          onRecall={selectedHubPhoto.messageId && accountId
            && (selectedHubPhoto.uploader?.userId || selectedHubPhoto.uploader?.user?.id) === accountId
            ? () => confirmRecallItem(selectedHubPhoto.messageId!)
            : undefined}
        />
      )}
    </View>
  );
};

const createStyles = (colors: any, isDark: boolean, photoSize: number) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: 14,
    },
    headerIconBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : colors.hairline,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.25 : 0.06,
      shadowRadius: 4,
      elevation: 2,
    },
    chipBtn: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      borderWidth: StyleSheet.hairlineWidth,
    },
    chipText: {
      fontSize: 11,
      fontWeight: '600',
    },
    filterSectionTitle: {
      fontSize: 12,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: 2,
    },
    applyFilterBtn: {
      width: '100%',
      paddingVertical: 12,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 10,
    },
    applyFilterText: {
      fontSize: 14,
      fontWeight: '700',
    },
    selectCheckbox: {
      position: 'absolute',
      top: 6,
      right: 6,
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 1.5,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dateFieldBtn: {
      flex: 1,
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderRadius: 12,
      borderWidth: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    filterModalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'flex-end',
    },
    filterModalContent: {
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 20,
    },
    albumMetaPill: {
      padding: 12,
      borderRadius: 14,
      borderWidth: 1,
      marginBottom: 8,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    metaText: {
      fontSize: 12,
      fontWeight: '500',
    },
    metaDot: {
      fontSize: 12,
    },
    photosGrid: {
      paddingHorizontal: 12,
      gap: 6,
    },
    photoThumbWrapper: {
      width: photoSize,
      height: photoSize,
      margin: 3,
      borderRadius: webUserRadius.button,
      overflow: 'hidden',
      backgroundColor: colors.wash,
    },
    photoThumb: {
      width: '100%',
      height: '100%',
      resizeMode: 'cover',
    },
    emptyContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      padding: 32,
    },
    emptyTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
      marginTop: 12,
      textAlign: 'center',
    },
    emptySub: {
      fontSize: 12,
      color: colors.subtle,
      textAlign: 'center',
      marginTop: 4,
      lineHeight: 18,
    },
    createEmptyBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 12,
      marginTop: 16,
    },
    createEmptyText: {
      fontSize: 13,
      fontWeight: '700',
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'flex-end',
    },
    modalContent: {
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      borderTopWidth: 1,
      padding: 20,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 16,
    },
    modalTitle: {
      fontSize: 15,
      fontWeight: '700',
    },
    formErrorBox: {
      backgroundColor: isDark ? 'rgba(185, 28, 28, 0.14)' : 'rgba(185, 28, 28, 0.08)',
      borderWidth: 1,
      borderColor: MOBILE_PALETTE.dangerDark,
      borderRadius: webUserRadius.button,
      paddingHorizontal: 12,
      paddingVertical: 8,
      marginBottom: 12,
    },
    formErrorText: {
      color: colors.danger,
      fontSize: 12,
      fontWeight: '600',
    },
    formGroup: {
      marginBottom: 14,
    },
    label: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.subtle,
      marginBottom: 6,
    },
    input: {
      borderWidth: 1,
      borderRadius: webUserRadius.button,
      paddingHorizontal: 12,
      paddingVertical: 8,
      fontSize: 13,
    },
    modalButtons: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: 8,
      marginTop: 10,
    },
    cancelBtn: {
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    cancelText: {
      fontSize: 13,
      color: colors.subtle,
      fontWeight: '600',
    },
    submitBtn: {
      paddingHorizontal: 16,
      paddingVertical: 9,
      borderRadius: webUserRadius.button,
      minWidth: 100,
      alignItems: 'center',
      justifyContent: 'center',
    },
    submitText: {
      fontSize: 13,
      fontWeight: '700',
    },

    noticeWrapper: {
      position: 'absolute',
      left: 16,
      right: 16,
      zIndex: 45,
      alignItems: 'center',
    },
    noticeBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 14,
      borderWidth: 1,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.16,
      shadowRadius: 8,
      elevation: 6,
    },
    noticeText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '600',
    },
    inlineConfirmCard: {
      position: 'absolute',
      left: 16,
      right: 16,
      zIndex: 28,
      borderRadius: 14,
      borderWidth: 1,
      padding: 12,
      gap: 10,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.18,
      shadowRadius: 8,
      elevation: 5,
    },
    inlineConfirmText: {
      fontSize: 12,
      fontWeight: '600',
      lineHeight: 17,
    },
    inlineConfirmActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: 8,
    },
    inlineCancelBtn: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8,
      borderWidth: 1,
    },
    inlineCancelText: {
      fontSize: 12,
      fontWeight: '600',
    },
    inlineDangerBtn: {
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: MOBILE_PALETTE.dangerDark,
      minWidth: 72,
      alignItems: 'center',
      justifyContent: 'center',
    },
    inlineDangerText: {
      color: MOBILE_PALETTE.white,
      fontSize: 12,
      fontWeight: '700',
    },
    hubMediaRow: { gap: 6, marginBottom: 6 },
    hubMediaTile: { borderRadius: 10, overflow: 'hidden' },
    hubPageSpinner: { minHeight: 48, marginVertical: 4 },
    hubPageError: { alignItems: 'center', paddingTop: 8 },
    hubPlayIcon: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
    hubStateAction: { minHeight: 48, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 16 },
    hubDivider: { height: StyleSheet.hairlineWidth },
    hubRow: { flexDirection: 'row', alignItems: 'center', minHeight: 64 },
    hubRowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingLeft: 12 },
    hubRowDetails: { flex: 1, minWidth: 0, gap: 3 },
    hubRowSender: { maxWidth: 200, fontSize: 11 },
    hubEmpty: { borderWidth: 1, borderStyle: 'dashed', borderRadius: webUserRadius.surface },
    hubPreviewFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
    linkIconCircle: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
    },
    fileExtBadge: {
      borderWidth: StyleSheet.hairlineWidth,
      width: 38,
      height: 38,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    linkDomain: {
      fontSize: 13,
      fontWeight: '700',
    },
    linkUrl: {
      fontSize: 11,
    },
    linkActionBtn: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
