import type { Gift, SiteSettings } from "./types";

export const fallbackSettings: SiteSettings = {
  brideName: "Annelise",
  groomName: "Carlos",
  eventDate: "2027-04-10",
  eventTime: "16:00",
  ceremonyLocation: "Paróquia São Pedro, Umbará",
  receptionLocation: "Mandirituba, PR",
  welcomeMessage:
    "A cerimônia é na Paróquia São Pedro, em Umbará, às 16h00. Depois seguimos para a festa em Mandirituba. Contamos com a sua presença.",
  coupleStory: "Nossa história será contada aqui.",
  notices:
    "Chegue com alguns minutos de antecedência e venha com o coração leve. O restante, a gente celebra junto.",
  heroImageUrl: null,
};

export const fallbackGifts: Gift[] = [
  {
    id: "demo-geladeira",
    name: "A geladeira dos sonhos",
    description:
      "Para guardar os jantares de domingo, os brindes e todos os churrascos que o Carlos prometer fazer.",
    price: 850,
    imageUrl: null,
    active: true,
    displayOrder: 1,
    category: "TRADICIONAL",
    quantity: 1, giftedQuantity: 0, remainingQuantity: 1, soldOut: false,
    receiptType: "PIX", externalUrl: null, partnerStore: null,
  },
  {
    id: "demo-lua-de-mel",
    name: "Um pôr do sol na lua de mel",
    description:
      "Uma pequena ajuda para transformar a nossa primeira viagem como casados em uma memória inesquecível.",
    price: 380,
    imageUrl: null,
    active: true,
    displayOrder: 2,
    category: "TRADICIONAL",
    quantity: 1, giftedQuantity: 0, remainingQuantity: 1, soldOut: false,
    receiptType: "PIX", externalUrl: null, partnerStore: null,
  },
  {
    id: "demo-cafe",
    name: "Café para dois, para sempre",
    description:
      "Para começar as manhãs devagar, com café passado e planos para o dia.",
    price: 220,
    imageUrl: null,
    active: true,
    displayOrder: 3,
    category: "TRADICIONAL",
    quantity: 1, giftedQuantity: 0, remainingQuantity: 1, soldOut: false,
    receiptType: "PIX", externalUrl: null, partnerStore: null,
  },
  {
    id: "demo-sofa",
    name: "O cantinho do filme",
    description:
      "Para maratonar séries, receber os amigos e disputar quem fica com o lado mais confortável do sofá.",
    price: 490,
    imageUrl: null,
    active: true,
    displayOrder: 4,
    category: "TRADICIONAL",
    quantity: 1, giftedQuantity: 0, remainingQuantity: 1, soldOut: false,
    receiptType: "PIX", externalUrl: null, partnerStore: null,
  },
  {
    id: "demo-jantar",
    name: "Primeiro jantar de casados",
    description:
      "Um brinde ao começo da vida a dois — com sobremesa, porque toda boa história merece.",
    price: 180,
    imageUrl: null,
    active: true,
    displayOrder: 5,
    category: "TRADICIONAL",
    quantity: 1, giftedQuantity: 0, remainingQuantity: 1, soldOut: false,
    receiptType: "PIX", externalUrl: null, partnerStore: null,
  },
  {
    id: "demo-casa",
    name: "Um pedacinho do nosso lar",
    description:
      "Uma contribuição livre para os detalhes que vão deixar a nossa casa com a nossa cara.",
    price: 300,
    imageUrl: null,
    active: true,
    displayOrder: 6,
    category: "TRADICIONAL",
    quantity: 1, giftedQuantity: 0, remainingQuantity: 1, soldOut: false,
    receiptType: "PIX", externalUrl: null, partnerStore: null,
  },
];
