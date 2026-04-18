/**
 * Barrel de ícones usados na UI da extensão.
 *
 * Usa Lucide (via `react-icons/lu`) por consistência com o estilo stroke
 * fino dos ícones custom em `src/options/components/Icons.tsx`. Centralizar
 * aqui facilita trocar a biblioteca ou o mapeamento semântico sem caçar
 * imports pelo projeto.
 *
 * Convenção: NÃO re-exportar com rename genérico — sempre usar o nome Lu*
 * do react-icons pra que seja óbvio na tree de imports.
 */

export {
  // Navegação / disclosure
  LuArrowLeft,
  LuChevronRight,
  LuChevronDown,
  LuChevronUp,
  LuX,

  // Estados de ação
  LuCheck,
  LuPencil,
  LuRefreshCw,
  LuArrowRightLeft,
  LuBan,
  LuPlus,
  LuMinus,

  // Info / ajuda
  LuInfo,
  LuFileText,
  LuSearch,
} from 'react-icons/lu';
