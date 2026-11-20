export type InvitationGuide = {
  attireTitle: string;
  attireDescription: string;
  attireNote: string;
  rulesTitle: string;
  rules: { title: string; description: string; linkUrl?: string | null; linkLabel?: string | null; visible?: boolean | null }[];
  copy?: Record<string, string> | null;
  sections?: { id: "HEADING" | "PHOTO" | "DIRECTIONS" | "NOTES" | "RESPONSE" | "SIGNATURE"; visible: boolean }[] | null;
  openFirstRule?: boolean | null;
  attireFirst?: boolean | null;
};

export type GiftDelivery = {
  enabled: boolean;
  title: string;
  message: string;
  recipient: string;
  address: string;
};

export type SiteSettings = {
  giftPricing?: GiftPricing;
  paymentProvider?: "ASAAS" | "INFINITEPAY";
  version: number;
  brideName: string;
  groomName: string;
  eventDate: string;
  eventTime: string;
  ceremonyLocation: string;
  receptionLocation: string;
  receptionMapUrl?: string | null;
  welcomeMessage: string | null;
  coupleStory: string | null;
  notices: string | null;
  invitationGuide?: InvitationGuide | null;
  giftDelivery?: GiftDelivery | null;
  heroImageUrl: string | null;
  welcomeImageUrl?: string | null;
  closingImageUrl?: string | null;
  contactEmail?: string | null;
  updatedAt?: string;
};

export type PartnerStore = "MAGAZINE_LUIZA" | "HAVAN" | "CAMICADO" | "MERCADO_LIVRE" | "SHOPEE" | "AMAZON" | "OUTRA";

export type Gift = {
  pricing?: GiftPricingQuote | null;
  version: number;
  id: string;
  name: string;
  description: string | null;
  price: number | null;
  imageUrl: string | null;
  imagePublicId?: string | null;
  active: boolean;
  displayOrder: number;
  category: "TRADICIONAL" | "DIVERTIDO";
  quantity: number;
  giftedQuantity: number;
  remainingQuantity: number;
  soldOut: boolean;
  manuallyGifted?: boolean;
  gifted?: boolean;
  receiptType: "PIX" | "LOJA_EXTERNA";
  externalUrl: string | null;
  partnerStore: PartnerStore | null;
  createdAt?: string;
  updatedAt?: string;
};

export type GiftPricing = {
  pixAtBase?: boolean;
  cardFeePercent: number;
  pixDiscountPercent: number;
  interestFreeInstallments: number;
  calculation: "MARKUP" | "COVER_FEE";
};

export type GiftPricingQuote = {
  cardPrice: number;
  pixPrice: number;
  interestFreeInstallments: number;
  pixDiscountPercent: number;
};

export type InvitationType = "NAO_DEFINIDO" | "FISICO" | "VIRTUAL";

export type Guest = {
  invitationType?: InvitationType;
  version: number;
  id: string;
  name: string;
  inviteCode: string;
  allowedCompanions: number;
  confirmedCompanions: number;
  attendanceConfirmed: boolean;
  rsvpStatus: "PENDENTE" | "CONFIRMADO" | "RECUSADO";
  phone: string | null;
  email?: string | null;
  tableNumber?: string | null;
  members?: GuestMember[];
  whatsappStatus: "PENDENTE" | "ENVIANDO" | "ENVIADO" | "ERRO";
  whatsappError: string | null;
  whatsappSentAt: string | null;
  respondedAt: string | null;
  createdAt: string;
};

export type GuestMember = {
  id?: string;
  name: string;
  category: "ADULTO" | "CRIANCA";
};

export type RsvpGuest = {
  version?: number;
  name: string;
  allowedCompanions: number;
  confirmedCompanions: number;
  status: "PENDENTE" | "CONFIRMADO" | "RECUSADO";
};

export type GuestMessage = {
  guestName: string;
  message: string;
  createdAt: string;
};

export type TransactionStatus =
  | "CREATING"
  | "PENDING"
  | "PAID"
  | "FAILED"
  | "EXPIRED"
  | "CANCELLED"
  | "REFUNDED";

export type PixCheckout = {
  transactionId: string;
  status: TransactionStatus;
  amount: number;
  pixCopyPaste: string | null;
  qrCodeBase64: string | null;
  expirationDate: string | null;
  expiresAt: string | null;
};

export type CardCheckout = {
  transactionId: string;
  status: TransactionStatus;
  amount: number;
  checkoutUrl: string;
};

export type CheckoutStatus = {
  transactionId: string;
  status: TransactionStatus;
  paymentMethod: "PIX" | "CREDIT_CARD" | "HOSTED";
  paymentProvider?: "ASAAS" | "INFINITEPAY";
  giftName: string;
  amount: number;
  paidAt: string | null;
  expiresAt: string | null;
};

export type DashboardSummary = {
  totalReceived: number;
  paidTransactions: number;
  pendingTransactions: number;
  giftsAvailable: number;
};

export type GiftTransaction = {
  id: string;
  giftId: string;
  giftName: string;
  guestName: string;
  guestEmail: string;
  guestMessage: string | null;
  amount: number;
  paymentMethod: "PIX" | "CREDIT_CARD" | "HOSTED";
  paymentProvider?: "ASAAS" | "INFINITEPAY";
  status: TransactionStatus;
  asaasPaymentId: string | null;
  paidAt: string | null;
  expiresAt: string | null;
  createdAt: string;
};

export type PageResponse<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

export type LoginResponse = {
  accessToken: string;
  tokenType: string;
  expiresAt: string;
};

export type MediaUpload = {
  url: string;
  publicId: string;
};

export type AlbumEvent = {
  version: number;
  slug: string;
  name: string;
  eventDate: string | null;
  status: "OPEN" | "CLOSED";
  uploadsEnabled: boolean;
  approvedPhotos: number;
  guests: number;
};

export type AlbumProfile = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
};

export type AlbumSession = {
  token: string;
  csrfToken: string;
  profile: AlbumProfile;
  event: AlbumEvent;
};

export type AlbumMediaType = "IMAGE" | "VIDEO";
export type AlbumPlacement = "STORY" | "FEED" | "STORY_AND_FEED";

export type AlbumPhotoImage = {
  id: string;
  imageUrl: string;
  width: number;
  height: number;
  mediaType?: AlbumMediaType;
  thumbnailUrl?: string | null;
  durationSeconds?: number | null;
};

export type AlbumPhoto = {
  version: number;
  id: string;
  imageUrl: string;
  width: number;
  height: number;
  images?: AlbumPhotoImage[];
  author: AlbumProfile;
  likes: number;
  likedByMe: boolean;
  comments: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  mediaType?: AlbumMediaType;
  placement?: AlbumPlacement;
  thumbnailUrl?: string | null;
  durationSeconds?: number | null;
  displayOrder?: number;
};

export type AlbumPhotoPage = PageResponse<AlbumPhoto>;

export type AlbumComment = {
  version: number;
  id: string;
  author: AlbumProfile;
  body: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
};

export type AlbumNotificationType = "LIKE" | "COMMENT" | "REPLY";

export type AlbumNotification = {
  id: string;
  type: AlbumNotificationType;
  postId: string;
  commentId: string | null;
  actor: AlbumProfile;
  read: boolean;
  createdAt: string;
};

export type AlbumNotificationList = {
  notifications: AlbumNotification[];
  unread: number;
};

export type AlbumUpload = {
  photos: AlbumPhoto[];
  pendingReview: boolean;
};

export type AlbumAdminSummary = {
  event: AlbumEvent;
  pendingPhotos: number;
  pendingComments: number;
  totalLikes: number;
  totalComments: number;
};
