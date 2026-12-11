/** Category icons for the atlas map (one per display group; generated PNGs, 48 px, white ring). */
export const GROUP_ICONS = {
  temple: require('../../../assets/atlas-icons/temple.png'),
  water: require('../../../assets/atlas-icons/water.png'),
  ghat: require('../../../assets/atlas-icons/ghat.png'),
  forest: require('../../../assets/atlas-icons/forest.png'),
  leela: require('../../../assets/atlas-icons/leela.png'),
  ashram: require('../../../assets/atlas-icons/ashram.png'),
  baithak: require('../../../assets/atlas-icons/baithak.png'),
  samadhi: require('../../../assets/atlas-icons/samadhi.png'),
  hill: require('../../../assets/atlas-icons/hill.png'),
  monument: require('../../../assets/atlas-icons/monument.png'),
  stop: require('../../../assets/atlas-icons/stop.png'),
  village: require('../../../assets/atlas-icons/village.png'),
  seva: require('../../../assets/atlas-icons/seva.png'),
  facility: require('../../../assets/atlas-icons/facility.png'),
  names: require('../../../assets/atlas-icons/names.png'),
} as Record<string, number>;

/** Colour per group, used for the circle fallback under each icon and for list badges. */
export const GROUP_COLORS: Record<string, string> = {
  temple: '#C2410C', water: '#1D6FA5', ghat: '#0E7490', forest: '#2F7D32', leela: '#B4236B', ashram: '#8A5A14', baithak: '#7C4DAA',
  samadhi: '#5B6470', hill: '#7A5C3E', monument: '#A16207', stop: '#B91C1C', village: '#4D7C0F', seva: '#9A3412', facility: '#475569', names: '#64748B',
};
