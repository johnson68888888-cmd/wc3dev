// Loot quality grades, lowest first (index = grade); the equipment system adds its numbers to each row.
export const QUALITY = [
  { key: 'white', name: '白色' },
  { key: 'green', name: '绿色' },
  { key: 'blue', name: '蓝色' },
  { key: 'purple', name: '紫色' },
  { key: 'orange', name: '橙色' },
] as const satisfies readonly { key: string; name: string }[];
