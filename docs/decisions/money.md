# Decisions · Expenses and Spending

Append-only. The [index](../decisions.md) shows which are still active.

## D8

Buying list (T101, 2026-12-17). The Purchased view is the archive; there is no archived flag. Remove deletes an order behind the shared confirmation and 10-second Undo. Quantity is 1 to 99,999. Prices are whole cents shown as plain numbers without a currency symbol. The unit-price chart appears from a product's sixth purchase counted across all its orders. Weekly bars follow the group filter. Purchases stay out of Calendar, Today and the CLI daily summary.

## D9

Expenses (T104, 2026-12-17). Tempo gains an expense tracker. No splitting with other people: only the owner's own spending is stored. Money is its own area, apart from the core of task management, focus and activity logging and the related journal and habits. The Buying list leaves the task Lists section and lives under Money with Expenses. A purchase logged on the Buying list also counts as an expense, entered once.

## D10

Expense categories and limits (2026-12-17). Default categories: Groceries, Eating out, Bills (rent included), Transport, Home, Health, Entertainment, Electronics (big items) and Other, each with an emoji; the owner adds more. Each category keeps editable keywords for guessing; Groceries starts with chips, milk, meat, chicken, fruit, tuna and beans. Monthly limits are per category and informational: they never block a save, show no warning while adding and send no notification; limit status appears only on the Limits screen and the Spending page.

## D12

Big purchases (2026-12-17, supersedes the Electronics category in decision 10). The default category for big one-off items such as a power station or hard drive is "Big purchases" 🛍️. The Buying list group Electronics maps to it by default.

## D17

One category list for Money (2026-12-17, supersedes the Buying list groups and the group-to-category mapping in decisions 8 and 10). Buying list orders use the same categories as expenses: the order pane's Group becomes Category, the Buying list groups its rows by category, and a new category made from the Buying list joins the shared list on Limits. The separate groups such as "Everyday" and the Limits group mapping go away. Saved orders migrate once: each order's group becomes its mapped category, else the category with the same name, else the old defaults' aliases (Everyday → Groceries, Electronics → Big purchases), else Other. The server copies the database to <db>.before-v2.sqlite3 before this migration.

## D19

Calmer Money pages (2026-12-17, owner: "overall expenses has too many items that make me get headache"). Spending stays the one place for tiles, charts and the Limits link. Expenses keeps only: one add field at the top styled like the task inline add (quick add text such as "44.60 groceries", Enter adds, dated today), Add expense (dated today), month picker, search, and a Filter button whose menu lets him tick the categories he wants (default all). Expenses drops the tiles, the Limits and Spending buttons, the Add today button and the "Today's spending isn't added yet" banner; when today has no spending a small muted warning line remains with a No spend link. The separate Today's spending page and sidebar Add today label go. The Buying list looks like the task list (rows like tasks, add field at top), gets the same Filter button (categories, plus priority and due), and no longer manages categories: New category and category headers move out; categories are managed on Limits (reached from Spending).

## D20

Spending holds all money insights (2026-12-17). The Buying list Insights page moves into Spending and covers all spending, expenses and Buying list together: tabs Overview, By category, Trends, Weekly and By item. An item is an expense description or Buying list product matched case-insensitively ("milk" expenses with the Milk order); By item shows 6 months of spend per item and, where Buying list quantities exist, the unit-price chart.

## D23

One spending stream (2026-12-18). Buying list purchases are just planned buys, so Spending and its insights do not separate them from expenses: no Buying list bar colour or legend swatch, no "from the Buying list" counts, no "Buying list / Expense" source tags, no "On the Buying list" item note. Every purchase counts once under its category like any expense. The unit-price chart stays for items with repeat purchases, without naming where they came from.

## D32

No Buying list page (2026-12-29, supersedes decision 8, the Buying list parts of 9, 12, 13, 17, 19, 20 and 23, and the grocery part of 26). The owner never used it: things to buy are tasks in a plain "Buying list" list, and what was bought is an expense with its number of items. Schema version 3 converts saved orders once: each payment becomes an expense, and what is still to buy becomes a task on its due date with the priority, description and estimated price. The server first copies the database to <db>.before-v3.sqlite3. Payments with a price of zero are dropped, because an expense needs an amount. Items in By item are now matched by name only. Recipes no longer send ingredients anywhere.
