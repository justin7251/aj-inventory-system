import { OrderItem } from '../model/order.model';

function pennies(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100);
}

// Customer-paid delivery is passed through. Merchandise profit excludes postage and marketplace fees.
export function orderTotals(items: OrderItem[], delivery: number, discount: number) {
  const sales = items.reduce((sum, item) => sum + pennies(item.item_cost) * item.quantity, 0);
  const costs = items.reduce((sum, item) => sum + pennies(item.unitCostAtSale ?? 0) * item.quantity, 0);
  const net = sales - pennies(discount);
  return { total_cost: (net + pennies(delivery)) / 100, totalEarnings: (net - costs) / 100 };
}
