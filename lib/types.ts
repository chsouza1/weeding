export type SiteSettings = {
  brideName: string;
  groomName: string;
  eventDate: string;
  eventTime: string;
  ceremonyLocation: string;
  receptionLocation: string;
  welcomeMessage: string | null;
  coupleStory: string | null;
  notices: string | null;
  heroImageUrl: string | null;
  updatedAt?: string;
};

export type Gift = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  imagePublicId?: string | null;
  active: boolean;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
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
  | "REFUNDED";

export type PixCheckout = {
  transactionId: string;
  status: TransactionStatus;
  amount: number;
  pixCopyPaste: string | null;
  qrCodeBase64: string | null;
  expirationDate: string | null;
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
  paymentMethod: "PIX" | "CREDIT_CARD";
  giftName: string;
  amount: number;
  paidAt: string | null;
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
  paymentMethod: "PIX" | "CREDIT_CARD";
  status: TransactionStatus;
  asaasPaymentId: string | null;
  paidAt: string | null;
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
