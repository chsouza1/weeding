import type { Gift, SiteSettings } from "./types";

export const fallbackSettings: SiteSettings = {
  brideName: "Anne",
  groomName: "Carlos",
  eventDate: "2027-04-10",
  eventTime: "16:30",
  ceremonyLocation: "Paróquia São Pedro, Umbará",
  receptionLocation: "Mandirituba, PR",
  welcomeMessage:
    "Entre tantos caminhos, escolhemos caminhar juntos. E queremos você ao nosso lado para celebrar o começo deste novo capítulo.",
  coupleStory:
    "Nossa história foi construída nas pequenas coisas: conversas sem hora para terminar, planos rabiscados, viagens inesperadas e a certeza tranquila de ter encontrado um lar um no outro. Agora, estamos prontos para o nosso sim.",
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
