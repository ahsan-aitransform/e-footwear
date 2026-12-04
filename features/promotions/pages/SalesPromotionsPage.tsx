"use client";

import { PromotionRulesPage } from "./PromotionRulesPage";

// Store and Category Sales (docx 2.15, 2.16 on one screen): one discount on everything, or on whole categories, in the chosen stores between two moments.
export function SalesPromotionsPage() {
  return <PromotionRulesPage kindCode="SALES" />;
}
