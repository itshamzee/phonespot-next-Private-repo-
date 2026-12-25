-- Varelisten var langsom: mærket blev slået op én gang pr. vare (2.900 opslag).
-- Nu joines mærkerne én gang. Kolonnerne er uændrede.
CREATE OR REPLACE VIEW public.stock_overview AS
 WITH sku_rows AS (
         SELECT 'sku:'::text || p.id::text AS row_key,
            'sku'::text AS kind,
            p.id AS sku_product_id,
            NULL::uuid AS template_id,
            NULL::text AS storage,
            NULL::text AS grade,
            p.title AS name,
                CASE
                    WHEN p.subcategory = 'spare-part'::text OR p.category = 'spare-part'::text THEN 'reservedel'::text
                    ELSE 'tilbehoer'::text
                END AS item_type,
            'regular'::text AS vat_scheme,
            p.cost_price::bigint AS cost_price,
                CASE
                    WHEN p.sale_price IS NOT NULL AND p.sale_price < p.selling_price THEN p.sale_price
                    ELSE p.selling_price
                END::bigint AS price,
                CASE
                    WHEN p.sale_price IS NOT NULL AND p.sale_price < p.selling_price THEN p.sale_price
                    ELSE p.selling_price
                END::bigint AS price_max,
            COALESCE(p.always_in_stock, false) AS always_in_stock,
            COALESCE(s.qty_vejle, 0::bigint)::integer AS qty_vejle,
            COALESCE(s.qty_slagelse, 0::bigint)::integer AS qty_slagelse,
            COALESCE(s.qty_webshop, 0::bigint)::integer AS qty_webshop,
            s.min_vejle,
            s.min_slagelse,
            s.min_webshop,
            COALESCE(tr.in_transit, 0::bigint)::integer AS in_transit,
            lower(concat_ws(' '::text, p.title, p.ean, p.barcode, p.product_number)) AS search_text,
            COALESCE(p.repair_only, false) AS repair_only,
            COALESCE(s.res_vejle, 0::bigint)::integer AS reserved_vejle,
            COALESCE(s.res_slagelse, 0::bigint)::integer AS reserved_slagelse,
            COALESCE(s.qty_vejle_gaagade, 0::bigint)::integer AS qty_vejle_gaagade,
            COALESCE(s.qty_esbjerg, 0::bigint)::integer AS qty_esbjerg,
            COALESCE(s.qty_vejle_kontor, 0::bigint)::integer AS qty_vejle_kontor,
            s.min_vejle_gaagade,
            s.min_esbjerg,
            s.min_vejle_kontor,
            COALESCE(s.res_webshop, 0::bigint)::integer AS reserved_webshop,
            COALESCE(s.res_vejle_gaagade, 0::bigint)::integer AS reserved_vejle_gaagade,
            COALESCE(s.res_esbjerg, 0::bigint)::integer AS reserved_esbjerg,
            COALESCE(s.res_vejle_kontor, 0::bigint)::integer AS reserved_vejle_kontor,
            p.ean,
            p.barcode,
            p.images[1] AS image,
            COALESCE(mb.brand,
                CASE
                    WHEN p.device_model ~~ 'iPhone%'::text THEN 'iPhone'::text
                    WHEN p.device_model ~~ 'iPad%'::text THEN 'iPad'::text
                    WHEN p.device_model ~~ 'Galaxy%'::text THEN 'Samsung'::text
                    ELSE COALESCE(NULLIF(p.device_brand, ''::text), NULLIF(p.brand, ''::text))
                END) AS filter_brand,
            p.device_model AS filter_model,
            pc.name AS filter_category
           FROM sku_products p
             LEFT JOIN spare_part_categories pc ON pc.id = p.part_category_id
             LEFT JOIN ( SELECT lower(m.name) AS model_key, min(b.name) AS brand
                   FROM repair_models m
                     JOIN repair_brands b ON b.id = m.brand_id
                  GROUP BY (lower(m.name))) mb ON mb.model_key = lower(p.device_model)
             LEFT JOIN LATERAL ( SELECT sum(st.quantity) FILTER (WHERE l.slug = 'vejle'::text) AS qty_vejle,
                    sum(st.quantity) FILTER (WHERE l.slug = 'slagelse'::text) AS qty_slagelse,
                    sum(st.quantity) FILTER (WHERE l.slug = 'webshop'::text) AS qty_webshop,
                    max(st.min_level) FILTER (WHERE l.slug = 'vejle'::text) AS min_vejle,
                    max(st.min_level) FILTER (WHERE l.slug = 'slagelse'::text) AS min_slagelse,
                    max(st.min_level) FILTER (WHERE l.slug = 'webshop'::text) AS min_webshop,
                    sum(st.reserved_qty) FILTER (WHERE l.slug = 'vejle'::text) AS res_vejle,
                    sum(st.reserved_qty) FILTER (WHERE l.slug = 'slagelse'::text) AS res_slagelse,
                    sum(st.quantity) FILTER (WHERE l.slug = 'vejle-gaagade'::text) AS qty_vejle_gaagade,
                    sum(st.quantity) FILTER (WHERE l.slug = 'esbjerg'::text) AS qty_esbjerg,
                    sum(st.quantity) FILTER (WHERE l.slug = 'vejle-kontor'::text) AS qty_vejle_kontor,
                    max(st.min_level) FILTER (WHERE l.slug = 'vejle-gaagade'::text) AS min_vejle_gaagade,
                    max(st.min_level) FILTER (WHERE l.slug = 'esbjerg'::text) AS min_esbjerg,
                    max(st.min_level) FILTER (WHERE l.slug = 'vejle-kontor'::text) AS min_vejle_kontor,
                    sum(st.reserved_qty) FILTER (WHERE l.slug = 'webshop'::text) AS res_webshop,
                    sum(st.reserved_qty) FILTER (WHERE l.slug = 'vejle-gaagade'::text) AS res_vejle_gaagade,
                    sum(st.reserved_qty) FILTER (WHERE l.slug = 'esbjerg'::text) AS res_esbjerg,
                    sum(st.reserved_qty) FILTER (WHERE l.slug = 'vejle-kontor'::text) AS res_vejle_kontor
                   FROM sku_stock st
                     JOIN locations l ON l.id = st.location_id
                  WHERE st.product_id = p.id) s ON true
             LEFT JOIN LATERAL ( SELECT sum(ln.sent_qty - ln.received_qty - ln.returned_qty) AS in_transit
                   FROM stock_transfer_lines ln
                     JOIN stock_transfers t ON t.id = ln.transfer_id
                  WHERE ln.sku_product_id = p.id AND t.status = 'sent'::text) tr ON true
          WHERE COALESCE(p.is_active, true) OR p.repair_only
        ), device_rows AS (
         SELECT (((('dev:'::text || d.template_id::text) || ':'::text) || COALESCE(d.storage, ''::text)) || ':'::text) || d.grade AS row_key,
            'device'::text AS kind,
            NULL::uuid AS sku_product_id,
            d.template_id,
            d.storage,
            d.grade,
            ((t.display_name || COALESCE(' '::text || d.storage, ''::text)) || ' · '::text) || transfer_grade_label(d.grade) AS name,
            'serievare'::text AS item_type,
                CASE
                    WHEN bool_or(d.vat_scheme = 'brugtmoms'::text) THEN 'brugtmoms'::text
                    ELSE 'regular'::text
                END AS vat_scheme,
            round(avg(d.purchase_price))::bigint AS cost_price,
            min(d.selling_price)::bigint AS price,
            max(d.selling_price)::bigint AS price_max,
            false AS always_in_stock,
            count(*) FILTER (WHERE d.status = 'listed'::text AND l.slug = 'vejle'::text)::integer AS qty_vejle,
            count(*) FILTER (WHERE d.status = 'listed'::text AND l.slug = 'slagelse'::text)::integer AS qty_slagelse,
            count(*) FILTER (WHERE d.status = 'listed'::text AND l.slug = 'webshop'::text)::integer AS qty_webshop,
            NULL::integer AS min_vejle,
            NULL::integer AS min_slagelse,
            NULL::integer AS min_webshop,
            count(*) FILTER (WHERE d.status = 'in_transit'::text)::integer AS in_transit,
            lower(concat_ws(' '::text, t.display_name, d.storage, transfer_grade_label(d.grade), string_agg(DISTINCT concat_ws(' '::text, d.imei, d.barcode, d.serial_number), ' '::text))) AS search_text,
            false AS repair_only,
            0 AS reserved_vejle,
            0 AS reserved_slagelse,
            count(*) FILTER (WHERE d.status = 'listed'::text AND l.slug = 'vejle-gaagade'::text)::integer AS qty_vejle_gaagade,
            count(*) FILTER (WHERE d.status = 'listed'::text AND l.slug = 'esbjerg'::text)::integer AS qty_esbjerg,
            count(*) FILTER (WHERE d.status = 'listed'::text AND l.slug = 'vejle-kontor'::text)::integer AS qty_vejle_kontor,
            NULL::integer AS min_vejle_gaagade,
            NULL::integer AS min_esbjerg,
            NULL::integer AS min_vejle_kontor,
            0 AS reserved_webshop,
            0 AS reserved_vejle_gaagade,
            0 AS reserved_esbjerg,
            0 AS reserved_vejle_kontor,
            NULL::text AS ean,
            NULL::text AS barcode,
            NULL::text AS image,
                CASE
                    WHEN t.model ~~* 'iPhone%'::text THEN 'iPhone'::text
                    WHEN t.model ~~* 'iPad%'::text THEN 'iPad'::text
                    WHEN t.model ~~* 'MacBook%'::text THEN 'MacBook'::text
                    WHEN t.model ~~* 'Galaxy%'::text THEN 'Samsung'::text
                    ELSE NULL::text
                END AS filter_brand,
            t.model AS filter_model,
            NULL::text AS filter_category
           FROM devices d
             JOIN product_templates t ON t.id = d.template_id
             JOIN locations l ON l.id = d.location_id
          WHERE (d.status = ANY (ARRAY['listed'::text, 'reserved'::text, 'in_transit'::text])) AND d.source IS DISTINCT FROM 'foxway'::text
          GROUP BY d.template_id, d.storage, d.grade, t.display_name, t.model
        )
 SELECT sku_rows.row_key,
    sku_rows.kind,
    sku_rows.sku_product_id,
    sku_rows.template_id,
    sku_rows.storage,
    sku_rows.grade,
    sku_rows.name,
    sku_rows.item_type,
    sku_rows.vat_scheme,
    sku_rows.cost_price,
    sku_rows.price,
    sku_rows.price_max,
    sku_rows.always_in_stock,
    sku_rows.qty_vejle,
    sku_rows.qty_slagelse,
    sku_rows.qty_webshop,
    sku_rows.min_vejle,
    sku_rows.min_slagelse,
    sku_rows.min_webshop,
    sku_rows.in_transit,
    sku_rows.search_text,
    sku_rows.repair_only,
    sku_rows.reserved_vejle,
    sku_rows.reserved_slagelse,
    sku_rows.qty_vejle_gaagade,
    sku_rows.qty_esbjerg,
    sku_rows.qty_vejle_kontor,
    sku_rows.min_vejle_gaagade,
    sku_rows.min_esbjerg,
    sku_rows.min_vejle_kontor,
    sku_rows.reserved_webshop,
    sku_rows.reserved_vejle_gaagade,
    sku_rows.reserved_esbjerg,
    sku_rows.reserved_vejle_kontor,
    sku_rows.ean,
    sku_rows.barcode,
    sku_rows.image,
    sku_rows.filter_brand,
    sku_rows.filter_model,
    sku_rows.filter_category
   FROM sku_rows
UNION ALL
 SELECT device_rows.row_key,
    device_rows.kind,
    device_rows.sku_product_id,
    device_rows.template_id,
    device_rows.storage,
    device_rows.grade,
    device_rows.name,
    device_rows.item_type,
    device_rows.vat_scheme,
    device_rows.cost_price,
    device_rows.price,
    device_rows.price_max,
    device_rows.always_in_stock,
    device_rows.qty_vejle,
    device_rows.qty_slagelse,
    device_rows.qty_webshop,
    device_rows.min_vejle,
    device_rows.min_slagelse,
    device_rows.min_webshop,
    device_rows.in_transit,
    device_rows.search_text,
    device_rows.repair_only,
    device_rows.reserved_vejle,
    device_rows.reserved_slagelse,
    device_rows.qty_vejle_gaagade,
    device_rows.qty_esbjerg,
    device_rows.qty_vejle_kontor,
    device_rows.min_vejle_gaagade,
    device_rows.min_esbjerg,
    device_rows.min_vejle_kontor,
    device_rows.reserved_webshop,
    device_rows.reserved_vejle_gaagade,
    device_rows.reserved_esbjerg,
    device_rows.reserved_vejle_kontor,
    device_rows.ean,
    device_rows.barcode,
    device_rows.image,
    device_rows.filter_brand,
    device_rows.filter_model,
    device_rows.filter_category
   FROM device_rows;
