// Abre os dez cursos do catálogo com versões de homologação, como o seed faz no ambiente real.
export function openCatalog(app) {
  const slugs = app.sql.prepare('SELECT slug, title FROM catalog_courses').all();
  for (const { slug, title } of slugs) {
    const course = crypto.randomUUID(), version = crypto.randomUUID();
    app.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, title + ' (homologação)');
    app.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
    app.sql.prepare('INSERT INTO pix_offers(version_id,price_cents,discount_cents,enabled) VALUES (?,1990,0,1)').run(version);
    app.sql.prepare('UPDATE catalog_courses SET version_id=?, open=1 WHERE slug=?').run(version, slug);
  }
}
