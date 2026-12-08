# Flip Tracker

CS 111 Project 4 by Reza Zarlons.

A website for tracking Pokémon card flips: what you bought, what you sold, and how much profit you made.

## How to use it

1. Fill in the **Add a card** form (name, set, condition, buy price, date) and click **+ Add Card**.
2. Your card shows up in the **Inventory** tab. Search by name or set, or change the sort order.
3. Click a row to see more details about that card.
4. When you sell a card, click **Mark Sold**, enter the sale price, where it sold, and any fees, then click **Confirm Sale**. The card moves to the **Sold** tab with its profit.
5. The **Stats** tab shows your number of sales, average profit, best flip, money still in inventory, and a chart of profit by condition.

Cards are saved in your browser with `localStorage` (as JSON), so they're still there when you come back.

## Files

- `index.html` – page structure
- `styles.css` – styling
- `script.js` – all of the app's behavior
