-- Seed Data for Smokey's Protein Smoothies
-- 5 Physical Store Locations in Bali + Initial Categories + Sample Supplements

-- Stores
INSERT OR IGNORE INTO stores (id, name, slug, address, phone, maps_url, is_active) VALUES
(1, 'Smokey''s Nelayan', 'smokeys-nelayan', 'Jl. Nelayan No.16, Canggu, Kec. Kuta Utara, Kabupaten Badung, Bali 80361', '', 'https://www.google.com/search?q=smokey%27s+nelayan+protein+smoothies+health+supplements+vitamins+address&ludocid=16839405653140694818', 1),
(2, 'Smokey''s Tumbak Bayuh', 'smokeys-tumbak-bayuh', 'Jl. Raya Tumbak Bayuh, Kec. Mengwi, Kabupaten Badung, Bali 80351', '', 'https://www.google.com/maps?ftid=0x2dd239fc46e89dc5:0x17bdb30c6bd73009', 1),
(3, 'Smokey''s Babakan Protein', 'smokeys-babakan-protein', 'Jl. Raya Babakan, Canggu, Kec. Kuta Utara, Kabupaten Badung, Bali 80361', '', 'https://www.google.com/maps?ftid=0x2dd2397d029288f9:0xc8d1a4c82c80cefb', 1),
(4, 'Smokey''s Umalas', 'smokeys-umalas', 'Jl. Bumbak Dauh No.49a, Kerobokan, Kec. Kuta Utara, Kabupaten Badung, Bali 80361', '', 'https://www.google.com/search?q=smokey%27s+umalas+protein+smoothies+health+supplements+vitamins+address&ludocid=8948868130682973230', 1),
(5, 'Smokey''s Kedungu Protein', 'smokeys-kedungu-protein', 'Dusun Dauh Rurung, Belalang, Kec. Kediri, Kabupaten Tabanan, Bali 82121', '', 'https://www.google.com/search?q=smokey%27s+kedungu+protein+smoothies+health+supplements+vitamins+address&ludocid=9427234945785253161', 1);

-- Categories
INSERT OR IGNORE INTO categories (id, name, slug) VALUES
(1, 'Protein Powders', 'protein-powders'),
(2, 'Creatine & Performance', 'creatine-performance'),
(3, 'Vitamins & Minerals', 'vitamins-minerals'),
(4, 'Electrolytes & Hydration', 'electrolytes-hydration'),
(5, 'Amino Acids & Recovery', 'amino-acids-recovery'),
(6, 'Omega & Fatty Acids', 'omega-fatty-acids'),
(7, 'Greens & Superfoods', 'greens-superfoods'),
(8, 'Collagen & Joint Support', 'collagen-joint-support');

-- Sample Supplements (for initial verification; admins manage the full 300+ catalog via UI or CSV import)
INSERT OR IGNORE INTO supplements (id, name, slug, brand, category_id, description, is_active) VALUES
(1, 'Gold Standard 100% Whey Double Rich Chocolate', 'gold-standard-100-whey-double-rich-chocolate', 'Optimum Nutrition', 1, 'Whey protein isolate and concentrate blend in Double Rich Chocolate flavor. Ask our store staff for available container sizes.', 1),
(2, 'ISO100 Hydrolyzed Whey Protein Isolate Gourmet Vanilla', 'iso100-hydrolyzed-whey-gourmet-vanilla', 'Dymatize', 1, 'Hydrolyzed 100% whey protein isolate in Gourmet Vanilla.', 1),
(3, 'Organic Plant-Based Protein Creamy Chocolate', 'organic-plant-based-protein-creamy-chocolate', 'Orgain', 1, 'Plant-based protein blend made with pea, brown rice, and chia seed proteins.', 1),
(4, 'Micronized Creatine Monohydrate Unflavored', 'micronized-creatine-monohydrate-unflavored', 'Optimum Nutrition', 2, 'Pure micronized creatine monohydrate powder with no added flavors or fillers.', 1),
(5, 'Creapure Creatine Monohydrate', 'creapure-creatine-monohydrate', 'Myprotein', 2, 'High-purity Creapure creatine monohydrate powder.', 1),
(6, 'Vitamin C 1000mg with Rose Hips', 'vitamin-c-1000mg-rose-hips', 'NOW Foods', 3, 'Vitamin C 1000mg tablets formulated with rose hips.', 1),
(7, 'Vitamin D3 5000 IU Softgels', 'vitamin-d3-5000-iu-softgels', 'NOW Foods', 3, 'High-potency Vitamin D3 softgel capsules.', 1),
(8, 'Magnesium Glycinate 400mg', 'magnesium-glycinate-400mg', 'Doctor''s Best', 3, 'Chelated magnesium glycinate tablets.', 1),
(9, 'Hydration Electrolyte Powder Citrus Salt', 'hydration-electrolyte-powder-citrus-salt', 'LMNT', 4, 'Zero-sugar electrolyte drink mix packets in Citrus Salt flavor.', 1),
(10, 'Electrolyte Hydration Tub Lemon Lime', 'electrolyte-hydration-tub-lemon-lime', 'Ultima Replenisher', 4, 'Sugar-free daily electrolyte hydration powder.', 1),
(11, 'Essential Amino Energy Watermelon', 'essential-amino-energy-watermelon', 'Optimum Nutrition', 5, 'Amino acid blend with natural caffeine from green tea and green coffee extract.', 1),
(12, 'Ultra Omega-3 Fish Oil 500 EPA / 250 DHA', 'ultra-omega-3-fish-oil', 'NOW Foods', 6, 'Enteric-coated molecularly distilled fish oil softgels.', 1),
(13, 'Daily Supergreens Powder Berry', 'daily-supergreens-powder-berry', 'Athletic Greens / AG1', 7, 'Comprehensive greens and superfood powder blend.', 1),
(14, 'Collagen Peptides Unflavored', 'collagen-peptides-unflavored', 'Vital Proteins', 8, 'Grass-fed, pasture-raised bovine collagen peptides powder.', 1);

-- Initial Store Availability Matrix
INSERT OR IGNORE INTO supplement_availability (supplement_id, store_id, is_available, updated_by) VALUES
(1, 1, 1, 'seed'), (1, 2, 1, 'seed'), (1, 3, 1, 'seed'), (1, 4, 1, 'seed'), (1, 5, 1, 'seed'),
(2, 1, 1, 'seed'), (2, 2, 0, 'seed'), (2, 3, 1, 'seed'), (2, 4, 1, 'seed'), (2, 5, 0, 'seed'),
(3, 1, 1, 'seed'), (3, 2, 1, 'seed'), (3, 3, 0, 'seed'), (3, 4, 1, 'seed'), (3, 5, 1, 'seed'),
(4, 1, 1, 'seed'), (4, 2, 1, 'seed'), (4, 3, 1, 'seed'), (4, 4, 1, 'seed'), (4, 5, 1, 'seed'),
(5, 1, 1, 'seed'), (5, 2, 0, 'seed'), (5, 3, 1, 'seed'), (5, 4, 0, 'seed'), (5, 5, 1, 'seed'),
(6, 1, 1, 'seed'), (6, 2, 1, 'seed'), (6, 3, 1, 'seed'), (6, 4, 0, 'seed'), (6, 5, 1, 'seed'),
(7, 1, 1, 'seed'), (7, 2, 1, 'seed'), (7, 3, 0, 'seed'), (7, 4, 1, 'seed'), (7, 5, 0, 'seed'),
(8, 1, 1, 'seed'), (8, 2, 0, 'seed'), (8, 3, 1, 'seed'), (8, 4, 1, 'seed'), (8, 5, 1, 'seed'),
(9, 1, 1, 'seed'), (9, 2, 1, 'seed'), (9, 3, 1, 'seed'), (9, 4, 1, 'seed'), (9, 5, 1, 'seed'),
(10, 1, 0, 'seed'), (10, 2, 1, 'seed'), (10, 3, 1, 'seed'), (10, 4, 0, 'seed'), (10, 5, 1, 'seed'),
(11, 1, 1, 'seed'), (11, 2, 1, 'seed'), (11, 3, 0, 'seed'), (11, 4, 1, 'seed'), (11, 5, 0, 'seed'),
(12, 1, 1, 'seed'), (12, 2, 0, 'seed'), (12, 3, 1, 'seed'), (12, 4, 1, 'seed'), (12, 5, 1, 'seed'),
(13, 1, 1, 'seed'), (13, 2, 1, 'seed'), (13, 3, 1, 'seed'), (13, 4, 1, 'seed'), (13, 5, 0, 'seed'),
(14, 1, 1, 'seed'), (14, 2, 1, 'seed'), (14, 3, 0, 'seed'), (14, 4, 1, 'seed'), (14, 5, 1, 'seed');
