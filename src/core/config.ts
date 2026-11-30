/**
 * BEARTEC COMERCIO PRO CLOUD — configuração central do sistema.
 * Assinatura de propriedade (UUID v5): 2dfce9de-de4b-57ae-a291-a170c20195cd
 */
export const SYSTEM_SIGNATURE_UUID = '2dfce9de-de4b-57ae-a291-a170c20195cd' as const;

/** Frase em destaque — legado da família. Reaproveitar em projetos futuros. */
export const LEGACY_STATEMENT =
  'DEUS ACIMA DE TUDO, FAMILIA EM PRIMEIRO LUGAR, EM HOMENAGEM A SR. FLAVIO DOS ANJOS O LEGADO QUE PERMANECE O TRABALHO QUE DIGNIFICA O HOMEN.' as const;

export const SUPPORT_NAME = 'FABIO.TEC' as const;
export const SUPPORT_WHATSAPP = '71999383974' as const;

export const SYSTEM_NAME = 'BEARTEC COMERCIO PRO CLOUD' as const;
export const SUPPORT_BUTTON_LABEL = 'ajude o desenvolvedor' as const;
export const PIX_COPIA_COLA =
  '00020126330014br.gov.bcb.pix0111015619225015204000053039865802BR5921FABIO SILVA DOS ANJOS6009Sao Paulo62290525REC6AF09CB01264A2203363336304C140' as const;

/** Caminhos de armazenamento de dados — documentados também no painel administrativo. */
export const STORAGE_PATHS = {
  relational: 'PostgreSQL gerenciado via Supabase (schema public com RLS)',
  mediaProducts: 'merchants/{merchant_id}/products/{product_id}.webp',
  mediaLogo: 'merchants/{merchant_id}/brand/logo.webp',
  offlineIndexedDb: 'mercearia_pro_cloud_db',
  desktopLocalDir: './data/mercearia-pro-cloud/',
} as const;

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

export const TRIAL_DAYS = 20;
export const LICENSE_MONTHLY_CENTS = 3900;
export const LICENSE_ANNUAL_CENTS = 39000;
export const STOCK_RESERVATION_MINUTES = 15;
export const DEFAULT_SAFETY_MARGIN = 0;

export const NICHE_LABELS = {
  comercio_geral: 'Comércio Geral / Loja',
  mercearia: 'Mercearia / Minimercado',
  hortifruti: 'Hortifrúti',
  acougue: 'Açougue / Carnes',
  padaria: 'Padaria / Confeitaria',
  adega: 'Adega / Bebidas',
  petshop: 'Pet Shop / Agro',
  roupas: 'Moda / Roupas',
  farmacia: 'Farmácia / Saúde',
  beleza: 'Beleza / Estética',
  moveis: 'Móveis / Decoração',
  eletronicos: 'Eletrônicos / Informática',
  servicos: 'Serviços Profissionais',
  escola: 'Educação / Cursos',
  academia: 'Academia / Fitness',
  auto: 'Autopeças / Oficina',
  imobiliaria: 'Imobiliária / Construção',
} as const;

export const DEFAULT_CATEGORIES: Record<keyof typeof NICHE_LABELS, string[]> = {
  comercio_geral: ['Destaques', 'Utilidades', 'Casa', 'Escritório', 'Presentes', 'Outros'],
  mercearia: ['Alimentos', 'Bebidas', 'Limpeza', 'Higiene', 'Padaria', 'Congelados'],
  hortifruti: ['Frutas', 'Verduras', 'Legumes', 'Temperos', 'Orgânicos', 'Sucos'],
  acougue: ['Bovinos', 'Suínos', 'Aves', 'Peixes', 'Frios', 'Embutidos'],
  padaria: ['Pães', 'Bolos', 'Doces', 'Salgados', 'Café', 'Confeitaria'],
  adega: ['Vinhos', 'Cervejas', 'Destilados', 'Refrigerantes', 'Águas', 'Sucos'],
  petshop: ['Cães', 'Gatos', 'Aves', 'Higiene', 'Acessórios', 'Agro'],
  roupas: ['Masculino', 'Feminino', 'Infantil', 'Calçados', 'Acessórios', 'Promoções'],
  farmacia: ['Medicamentos', 'Genéricos', 'Vitaminas', 'Higiene', 'Beleza', 'Saúde'],
  beleza: ['Cabelo', 'Unhas', 'Maquiagem', 'Skincare', 'Perfumes', 'Tratamentos'],
  moveis: ['Sala', 'Quarto', 'Cozinha', 'Escritório', 'Decoração', 'Ofertas'],
  eletronicos: ['Celulares', 'Computadores', 'Áudio', 'TV e Vídeo', 'Acessórios', 'Garantias'],
  servicos: ['Consultoria', 'Instalação', 'Manutenção', 'Design', 'Desenvolvimento', 'Pacotes'],
  escola: ['Cursos', 'Material', 'Livros', 'Oficinas', 'Mensalidades', 'Extras'],
  academia: ['Musculação', 'Cardio', 'Aulas', 'Personal', 'Suplementos', 'Planos'],
  auto: ['Peças', 'Serviços', 'Lubrificantes', 'Pneus', 'Acessórios', 'Oficina'],
  imobiliaria: ['Aluguel', 'Venda', 'Imóveis Novos', 'Terrenos', 'Condomínios', 'Documentação'],
};

export const CATALOG_ITEM_LABELS = ['produto', 'serviço', 'item', 'peça'] as const;

export const DEFAULT_DELIVERY_REGIONS = [
  'Centro',
  'Zona Norte',
  'Zona Sul',
  'Zona Leste',
  'Zona Oeste',
  'Bairro Alto',
  'Jardim das Flores',
  'Vila Nova',
  'Distrito Industrial',
  'Região Metropolitana',
] as const;

export const MAX_DELIVERY_REGIONS = 10;

export const READY_THEMES = [
  { name: 'Verde Fresco', primary: '#16a34a', accent: '#f59e0b', tone: '#ffffff' },
  { name: 'Laranja Mercado', primary: '#ea580c', accent: '#0ea5e9', tone: '#fffbeb' },
  { name: 'Azul Frio', primary: '#0284c7', accent: '#f43f5e', tone: '#f8fafc' },
  { name: 'Vinho Açougue', primary: '#9f1239', accent: '#eab308', tone: '#fffaf5' },
  { name: 'Crema Padaria', primary: '#92400e', accent: '#f97316', tone: '#fffdf7' },
] as const;

export const UNIT_TYPES = ['un', 'kg', 'g', 'L', 'ml', 'pct'] as const;
