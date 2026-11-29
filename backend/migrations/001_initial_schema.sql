CREATE TABLE outlets (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(20) NOT NULL,
    name VARCHAR(120) NOT NULL,
    address TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT outlets_code_key UNIQUE (code),
    CONSTRAINT outlets_code_format CHECK (code ~ '^[A-Z0-9-]+$')
);

CREATE TABLE menu_items (
    id BIGSERIAL PRIMARY KEY,
    sku VARCHAR(40) NOT NULL,
    name VARCHAR(120) NOT NULL,
    description TEXT,
    category VARCHAR(60),
    base_price NUMERIC(12, 2) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT menu_items_sku_key UNIQUE (sku),
    CONSTRAINT menu_items_base_price_non_negative CHECK (base_price >= 0)
);

CREATE INDEX menu_items_category_idx ON menu_items (category);

CREATE TABLE outlet_menu_items (
    outlet_id BIGINT NOT NULL REFERENCES outlets (id) ON DELETE CASCADE,
    menu_item_id BIGINT NOT NULL REFERENCES menu_items (id) ON DELETE RESTRICT,
    price_override NUMERIC(12, 2),
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (outlet_id, menu_item_id),
    CONSTRAINT outlet_menu_items_price_override_non_negative CHECK (
        price_override IS NULL OR price_override >= 0
    )
);

CREATE INDEX outlet_menu_items_menu_item_idx ON outlet_menu_items (menu_item_id);

CREATE TABLE inventories (
    outlet_id BIGINT NOT NULL,
    menu_item_id BIGINT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (outlet_id, menu_item_id),
    CONSTRAINT inventories_assignment_fkey FOREIGN KEY (outlet_id, menu_item_id)
        REFERENCES outlet_menu_items (outlet_id, menu_item_id) ON DELETE CASCADE,
    CONSTRAINT inventories_quantity_non_negative CHECK (quantity >= 0)
);

CREATE TABLE outlet_receipt_counters (
    outlet_id BIGINT PRIMARY KEY REFERENCES outlets (id) ON DELETE CASCADE,
    last_number BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT outlet_receipt_counters_non_negative CHECK (last_number >= 0)
);

CREATE TABLE sales (
    id BIGSERIAL PRIMARY KEY,
    outlet_id BIGINT NOT NULL REFERENCES outlets (id) ON DELETE RESTRICT,
    receipt_number BIGINT NOT NULL,
    receipt_code VARCHAR(40) NOT NULL,
    idempotency_key VARCHAR(64),
    item_count INTEGER NOT NULL,
    total_amount NUMERIC(14, 2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT sales_outlet_receipt_key UNIQUE (outlet_id, receipt_number),
    CONSTRAINT sales_outlet_idempotency_key UNIQUE (outlet_id, idempotency_key),
    CONSTRAINT sales_receipt_number_positive CHECK (receipt_number > 0),
    CONSTRAINT sales_item_count_positive CHECK (item_count > 0),
    CONSTRAINT sales_total_non_negative CHECK (total_amount >= 0)
);

CREATE INDEX sales_outlet_created_at_idx ON sales (outlet_id, created_at DESC);
CREATE INDEX sales_created_at_idx ON sales (created_at);

CREATE TABLE sale_items (
    id BIGSERIAL PRIMARY KEY,
    sale_id BIGINT NOT NULL REFERENCES sales (id) ON DELETE CASCADE,
    outlet_id BIGINT NOT NULL REFERENCES outlets (id) ON DELETE RESTRICT,
    menu_item_id BIGINT NOT NULL REFERENCES menu_items (id) ON DELETE RESTRICT,
    item_name VARCHAR(120) NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price NUMERIC(12, 2) NOT NULL,
    line_total NUMERIC(14, 2) NOT NULL,
    CONSTRAINT sale_items_sale_menu_item_key UNIQUE (sale_id, menu_item_id),
    CONSTRAINT sale_items_quantity_positive CHECK (quantity > 0),
    CONSTRAINT sale_items_unit_price_non_negative CHECK (unit_price >= 0),
    CONSTRAINT sale_items_line_total_matches CHECK (line_total = unit_price * quantity)
);

CREATE INDEX sale_items_outlet_menu_item_idx ON sale_items (outlet_id, menu_item_id) INCLUDE (quantity, line_total);
CREATE INDEX sale_items_menu_item_idx ON sale_items (menu_item_id);

CREATE TABLE inventory_movements (
    id BIGSERIAL PRIMARY KEY,
    outlet_id BIGINT NOT NULL REFERENCES outlets (id) ON DELETE CASCADE,
    menu_item_id BIGINT NOT NULL REFERENCES menu_items (id) ON DELETE RESTRICT,
    quantity_change INTEGER NOT NULL,
    quantity_after INTEGER NOT NULL,
    reason VARCHAR(20) NOT NULL,
    sale_id BIGINT REFERENCES sales (id) ON DELETE SET NULL,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT inventory_movements_reason_check CHECK (
        reason IN ('RESTOCK', 'ADJUSTMENT', 'SALE')
    ),
    CONSTRAINT inventory_movements_change_non_zero CHECK (quantity_change <> 0),
    CONSTRAINT inventory_movements_after_non_negative CHECK (quantity_after >= 0)
);

CREATE INDEX inventory_movements_outlet_item_idx ON inventory_movements (outlet_id, menu_item_id, created_at DESC);
CREATE INDEX inventory_movements_sale_idx ON inventory_movements (sale_id);
