# How `docs/catalog/data.md` is built

Which data the application owns, and what a developer must know before touching it.

## Not complete
Filled by: the program

Only there when files in the code look as if they belong on this page and gave no row. It names them, so that a missing row is not read as "there is none".

## What the data is about
Filled by: the AI tool, from the code

The four to eight most important tables in two or three sentences each: what they hold, and how they belong together in the business. Name the application that decides about data which is only copied here.

## Data model
Filled by: the program

Pictures of the tables and their keys.

## Links the schema does not show
Filled by: the AI tool, from the code

Columns that point to another table without a foreign key, or to data of another application. Look for names that end in `_id`, `_no`, `identifier`, and for how the code fills them.

```markdown
| Column | Points to | How you can see it |
|---|---|---|
| invoice.order_no | orders: shop_order.number | InvoiceService.java:77 |
```

None found: write that you looked, and where.

## Tables
Filled by: the program

Each table in a file of its own. The reference page for it is `table.md`.

## Logic in the database
Filled by: the program

Procedures, functions, triggers and views.

## Tables of other applications that are read here
Filled by: the program

A change there breaks this application without a warning.

## Reference values in the database
Filled by: the program

Rows that migrations put in.

## Reference values in code
Filled by: the program

Lists of fixed values.

## Reports
Filled by: the program

Reports with their fields and tables.
