// Favr design tokens. No colour outside this table.
export const colors = {
  bg: '#FFBAFF',
  ink: '#4A1048',
  accent: '#E0409F',
  card: '#FFFFFF',
  soft: '#FFE0FF',
  ok: '#B8206F',
} as const;

export const radius = { card: 24, pill: 999 } as const;

export const type = {
  title: { fontSize: 32, fontWeight: '700' as const, color: colors.ink },
  body: { fontSize: 17, color: colors.ink },
  small: { fontSize: 15, color: colors.ink },
};
