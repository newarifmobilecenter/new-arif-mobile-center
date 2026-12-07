/** Purchase par product ki cost "average" hoti hai: (purani stock x purani cost + naya maal x nayi cost) / kul stock.
 *  Stock 0 ya minus ho (ya purani cost 0) to nayi cost hi lagti hai. Mongo pipeline-update: stock bhi saath barhta hai. */
export function avgCostUpdate(qty: number, cost: number, extra: Record<string, unknown> = {}) {
  const oldCost = { $ifNull: ["$costPrice", 0] };
  return [{
    $set: {
      costPrice: { $cond: [
        { $and: [{ $gt: [{ $ifNull: ["$stock", 0] }, 0] }, { $gt: [oldCost, 0] }] },
        { $round: [{ $divide: [{ $add: [{ $multiply: ["$stock", oldCost] }, qty * cost] }, { $add: ["$stock", qty] }] }, 2] },
        cost,
      ] },
      stock: { $add: [{ $ifNull: ["$stock", 0] }, qty] },
      updatedAt: new Date(),
      ...extra,
    },
  }];
}
