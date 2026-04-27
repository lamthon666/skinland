// src/types/index.ts
export interface SkinItem {
  id: string;
  name: string;
  isStatTrak?: boolean; 
  wearTier: string;
  price: number;
  imageUrl: string;
  stock?: number;
}