// Run migration statements one by one (no CONCURRENTLY - not supported in transaction blocks)

const PROJECT = 'cwuyvdujjyflquoksqww';
const TOKEN = process.env.SUPABASE_ACCESS_TOKEN;

if (!TOKEN) {
  throw new Error('SUPABASE_ACCESS_TOKEN is not set');
}

const BASE_URL = `https://api.supabase.com/v1/projects/${PROJECT}/database/query`;
async function runQuery(sql, label) {
  const response = await fetch(BASE_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: sql }),
  });
  const result = await response.json();
  const ok = response.status >= 200 && response.status < 300;
  console.log(`[${ok ? 'OK' : 'ERROR'}] ${label} — HTTP ${response.status}`);
  if (!ok) {
    console.log('  Detail:', JSON.stringify(result));
  }
  return ok;
}

const statements = [
  ['CREATE EXTENSION IF NOT EXISTS pg_trgm;', 'pg_trgm extension'],

  // products indexes
  [`CREATE INDEX IF NOT EXISTS idx_products_active_created
    ON products (is_active, created_at DESC) WHERE is_active = true;`, 'idx_products_active_created'],

  [`CREATE INDEX IF NOT EXISTS idx_products_category_active_created
    ON products (category, is_active, created_at DESC) WHERE is_active = true;`, 'idx_products_category_active_created'],

  [`CREATE INDEX IF NOT EXISTS idx_products_featured_active
    ON products (is_featured, is_active, created_at DESC)
    WHERE is_active = true AND is_featured = true;`, 'idx_products_featured_active'],

  [`CREATE INDEX IF NOT EXISTS idx_products_slug
    ON products (slug) WHERE is_active = true;`, 'idx_products_slug'],

  [`CREATE INDEX IF NOT EXISTS idx_products_name_trgm
    ON products USING gin (name gin_trgm_ops);`, 'idx_products_name_trgm'],

  // product_variants
  [`CREATE INDEX IF NOT EXISTS idx_product_variants_product_active
    ON product_variants (product_id, is_active) WHERE is_active = true;`, 'idx_product_variants_product_active'],

  // nokos_catalog
  [`CREATE INDEX IF NOT EXISTS idx_nokos_catalog_active_stock
    ON nokos_catalog (is_active, stock) WHERE is_active = true AND stock > 0;`, 'idx_nokos_catalog_active_stock'],

  [`CREATE INDEX IF NOT EXISTS idx_nokos_catalog_country_active
    ON nokos_catalog (country, is_active, stock) WHERE is_active = true AND stock > 0;`, 'idx_nokos_catalog_country_active'],

  [`CREATE INDEX IF NOT EXISTS idx_nokos_catalog_product_active
    ON nokos_catalog (product, is_active, stock) WHERE is_active = true AND stock > 0;`, 'idx_nokos_catalog_product_active'],

  // nokosapi_catalog
  [`CREATE INDEX IF NOT EXISTS idx_nokosapi_catalog_active_stock
    ON nokosapi_catalog (is_active, stock) WHERE is_active = true AND stock > 0;`, 'idx_nokosapi_catalog_active_stock'],

  [`CREATE INDEX IF NOT EXISTS idx_nokosapi_catalog_country_active
    ON nokosapi_catalog (country, is_active, stock) WHERE is_active = true AND stock > 0;`, 'idx_nokosapi_catalog_country_active'],

  [`CREATE INDEX IF NOT EXISTS idx_nokosapi_catalog_product_active
    ON nokosapi_catalog (product, is_active, stock) WHERE is_active = true AND stock > 0;`, 'idx_nokosapi_catalog_product_active'],

  // orders
  [`CREATE INDEX IF NOT EXISTS idx_orders_user_created
    ON orders (user_id, created_at DESC);`, 'idx_orders_user_created'],

  [`CREATE INDEX IF NOT EXISTS idx_orders_email_created
    ON orders (customer_email, created_at DESC);`, 'idx_orders_email_created'],

  [`CREATE INDEX IF NOT EXISTS idx_orders_status_created
    ON orders (status, created_at DESC);`, 'idx_orders_status_created'],

  // nokos/nokosapi orders
  [`CREATE INDEX IF NOT EXISTS idx_nokos_orders_user_created
    ON nokos_orders (user_id, created_at DESC);`, 'idx_nokos_orders_user_created'],

  [`CREATE INDEX IF NOT EXISTS idx_nokosapi_orders_user_created
    ON nokosapi_orders (user_id, created_at DESC);`, 'idx_nokosapi_orders_user_created'],

  // categories
  [`CREATE INDEX IF NOT EXISTS idx_categories_active_sort
    ON categories (is_active, sort_order ASC) WHERE is_active = true;`, 'idx_categories_active_sort'],

  // profiles
  [`CREATE INDEX IF NOT EXISTS idx_profiles_role
    ON profiles (role) WHERE role IN ('admin', 'superadmin');`, 'idx_profiles_role'],

  // materialized view
  [`CREATE MATERIALIZED VIEW IF NOT EXISTS category_product_counts AS
    SELECT category, COUNT(*) AS product_count
    FROM products
    WHERE is_active = true
    GROUP BY category
    ORDER BY product_count DESC;`, 'category_product_counts materialized view'],

  [`CREATE UNIQUE INDEX IF NOT EXISTS idx_category_counts_category
    ON category_product_counts (category);`, 'idx_category_counts_category'],

  [`CREATE OR REPLACE FUNCTION refresh_category_product_counts()
    RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
    BEGIN
      REFRESH MATERIALIZED VIEW CONCURRENTLY category_product_counts;
      RETURN NULL;
    END;
    $$;`, 'refresh_category_product_counts function'],

  [`DROP TRIGGER IF EXISTS trigger_refresh_category_counts ON products;`, 'drop old trigger'],

  [`CREATE TRIGGER trigger_refresh_category_counts
    AFTER INSERT OR UPDATE OF category, is_active OR DELETE
    ON products
    FOR EACH STATEMENT
    EXECUTE FUNCTION refresh_category_product_counts();`, 'trigger_refresh_category_counts'],
];

let passed = 0;
let failed = 0;
for (const [sql, label] of statements) {
  const ok = await runQuery(sql, label);
  if (ok) passed++; else failed++;
}

console.log(`\nDone: ${passed} OK, ${failed} failed`);
