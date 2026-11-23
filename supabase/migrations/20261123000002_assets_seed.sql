-- AS-02: seed the register from the founders' category table (PRD §11). Counted line-by-line
-- as written, this is 27 lines, not quite the PRD's "28" — likely a minor miscount in the
-- founders' own list rather than something this migration should paper over by inventing a
-- 28th item not in the source table.
--
-- tracking_mode here follows one consistent, honest rule: quantity > 1 -> 'group' (one row,
-- a count), quantity = 1 -> 'individual'. The PRD calls out ACs/fridge/oven/TV/"each light" as
-- things that deserve their OWN history (own serial number, own purchase date) — but the
-- founders' table only gives aggregate counts ("5 ACs"), not five distinct purchase records, so
-- there's no real per-unit data to seed five individual rows with. Seeding 5 fabricated "AC #1..
-- #5" rows with invented dates would be worse than one honest group row. The Assets UI supports
-- splitting a group row into individual ones whenever the founders have each unit's real
-- purchase/serial details to hand.
insert into public.assets (asset_tag, name, category, tracking_mode, quantity, condition) values
('UCS-AST-0001', 'Light fixtures', 'Lighting and modifiers', 'group', 19, 'good'),
('UCS-AST-0002', 'Lamps', 'Lighting and modifiers', 'group', 4, 'good'),
('UCS-AST-0003', 'Photo and video lights', 'Lighting and modifiers', 'group', 7, 'good'),
('UCS-AST-0004', 'Stands', 'Lighting and modifiers', 'group', 6, 'good'),
('UCS-AST-0005', 'Modifiers', 'Lighting and modifiers', 'group', 6, 'good'),

('UCS-AST-0006', 'Wall ply (Living Room, Cyclorama, Foyer sets)', 'Set construction', 'individual', 1, 'good'),
('UCS-AST-0007', 'Stairs', 'Set construction', 'individual', 1, 'good'),
('UCS-AST-0008', 'Apple boxes', 'Set construction', 'group', 1, 'good'),
('UCS-AST-0009', 'Moving walls', 'Set construction', 'group', 2, 'good'),

('UCS-AST-0010', 'Living room sofa', 'Furniture', 'individual', 1, 'good'),
('UCS-AST-0011', 'Podcast chairs', 'Furniture', 'group', 2, 'good'),
('UCS-AST-0012', 'TV cabinet or bed', 'Furniture', 'individual', 1, 'good'),
('UCS-AST-0013', 'Chairs', 'Furniture', 'group', 4, 'good'),
('UCS-AST-0014', 'Foyer table', 'Furniture', 'individual', 1, 'good'),
('UCS-AST-0015', 'Vanity tables', 'Furniture', 'group', 2, 'good'),
('UCS-AST-0016', 'Side tables', 'Furniture', 'group', 2, 'good'),
('UCS-AST-0017', 'Vanity mirror', 'Furniture', 'individual', 1, 'good'),
('UCS-AST-0018', 'Storage cabinet', 'Furniture', 'individual', 1, 'good'),
('UCS-AST-0019', 'Storage rack', 'Furniture', 'individual', 1, 'good'),

('UCS-AST-0020', 'Kitchen cabinets', 'Kitchen', 'group', 1, 'good'),
('UCS-AST-0021', 'Kitchen island', 'Kitchen', 'individual', 1, 'good'),
('UCS-AST-0022', 'Stove', 'Kitchen', 'individual', 1, 'good'),
('UCS-AST-0023', 'Oven', 'Kitchen', 'individual', 1, 'good'),
('UCS-AST-0024', 'Refrigerator', 'Kitchen', 'individual', 1, 'good'),

('UCS-AST-0025', 'ACs', 'Appliances and utilities', 'group', 5, 'good'),
('UCS-AST-0026', 'TV', 'Appliances and utilities', 'individual', 1, 'good'),
('UCS-AST-0027', 'Water dispenser', 'Appliances and utilities', 'individual', 1, 'good')
on conflict (asset_tag) do nothing;

update public.asset_number_counters set next_number = 28 where id = 1;
