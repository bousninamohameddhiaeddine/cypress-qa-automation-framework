// =====================================================================
// Module : API — recherche de produits pilotée par un fichier CSV
// Story Jira : QAP-70 — Bonus : Restful Booker et un test piloté par un CSV
// Cas Jira   : QAP-125 — API05-CSV (Epic QAP-90)
// Données    : cypress/fixtures/search-terms.csv (jira,case,term,expected)
//
// Équivalent Newman : newman run collection.json -d search-terms.csv
//
// Pourquoi le reste du projet garde le JSON :
//   - le JSON est importé AVANT l'exécution → un test par ligne, avec sa clé Jira ;
//   - le CSV est lu PENDANT le test (cy.readFile) → toutes les lignes dans un
//     seul test, et la première ligne en échec arrête les suivantes.
// Le CSV reste utile quand des personnes non techniques fournissent les données (Excel).
// =====================================================================

// Lecture simple d'un CSV (sans bibliothèque) : 1re ligne = en-têtes.
// Limite : pas de virgule ni de guillemet dans les valeurs (suffisant ici).
const parseCsv = (text) => {
  const [header, ...lines] = text.trim().split(/\r?\n/);
  const keys = header.split(",");
  return lines.map((line) => Object.fromEntries(line.split(",").map((v, i) => [keys[i], v])));
};

describe("API - Recherche pilotée par un CSV", { tags: ["@regression", "@api"] }, () => {
  it("[QAP-125] API05-CSV - Recherche de produits depuis un fichier CSV", () => {
    cy.readFile("cypress/fixtures/search-terms.csv").then((text) => {
      const rows = parseCsv(text);
      expect(rows, "lignes du CSV").to.have.length.greaterThan(0);

      rows.forEach((row) => {
        cy.api("POST", "/api/searchProduct", { search_product: row.term }).then(({ body }) => {
          expect(body.responseCode, `${row.case} - responseCode`).to.eq(200);
          if (row.expected === "results") {
            expect(body.products, `${row.case} - produits trouvés`).to.not.be.empty;
          } else {
            expect(body.products, `${row.case} - aucun produit`).to.be.empty;
          }
        });
      });
    });
  });
});
