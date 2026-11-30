// Commandes personnalisées du projet
// (les captures d'écran sont gérées automatiquement dans e2e.js,
//  la navigation et les sélecteurs sont dans les Page Objects : cypress/pages/)
import { screenshotName } from "./screenshot";
import { HeaderLocators } from "../pages/locators";
import LoginPage from "../pages/LoginPage";
import { toApiAccount } from "./testUser";

// ---------------------------------------------------------------------
// Captures
// ---------------------------------------------------------------------

// cy.captureValidation() : prend la capture "PASSED" à un moment précis du test
// (au lieu de la fin). La capture automatique de fin de test est alors désactivée
// pour ce test, il n'y a donc qu'une seule capture.
Cypress.Commands.add("captureValidation", () => {
  Cypress.validationCaptured = true;
  cy.screenshot(screenshotName(Cypress.currentTest.title, "PASSED"), { capture: "viewport" });
});

// ---------------------------------------------------------------------
// Champs de formulaire (séance 1)
// ---------------------------------------------------------------------

// cy.get(...).fill(valeur) : vide le champ puis tape la valeur (si elle n'est pas vide).
// Permet de tester les champs vides sans que .type("") ne plante.
//
// Option { paste: true } : colle la valeur d'un seul coup au lieu de la taper.
// Utile pour un courriel avec espace : en tapant touche par touche, l'espace se retrouve
// en fin de texte et le navigateur le supprime (règle HTML des <input type="email">).
Cypress.Commands.add("fill", { prevSubject: "element" }, (subject, value, options = {}) => {
  const { paste, ...typeOptions } = options;
  cy.wrap(subject, { log: false }).clear();
  if (!value) return cy.wrap(subject, { log: false });

  if (paste) {
    cy.wrap(subject, { log: false }).invoke("val", value).trigger("input");
  } else {
    cy.wrap(subject, { log: false }).type(value, typeOptions);
  }
  return cy.wrap(subject, { log: false });
});

// cy.get(...).shouldBeInvalid() : le navigateur considère le champ comme invalide
// (validation HTML5 : champ obligatoire vide, courriel mal formé...).
// La bulle "Veuillez renseigner ce champ" n'est pas dans la page : on vérifie checkValidity().
Cypress.Commands.add("shouldBeInvalid", { prevSubject: "element" }, (subject) => {
  cy.wrap(subject).should(($el) => {
    expect($el[0].checkValidity(), "champ invalide").to.be.false;
  });
});

// cy.shouldNotBeDisplayed(selecteur) : l'élément est absent de la page OU caché.
// (should("not.be.visible") échoue si l'élément n'existe pas du tout)
Cypress.Commands.add("shouldNotBeDisplayed", (selector) => {
  cy.get("body").should(($body) => {
    expect($body.find(selector).filter(":visible").length, `${selector} affiché`).to.eq(0);
  });
});

// ---------------------------------------------------------------------
// Connexion mise en cache (séance 2)
// ---------------------------------------------------------------------

// cy.login(email, password) : la 1re fois on se connecte, ensuite Cypress restaure la session.
// ⚠️ Ne pas l'utiliser dans login.cy.js : ce fichier teste justement la connexion par l'interface.
Cypress.Commands.add("login", (email, password) => {
  cy.session(
    ["login", email], // identifiant du cache (pas de mot de passe dedans)
    () => {
      cy.visit("/login");
      LoginPage.login(email, password);
      cy.get(HeaderLocators.loggedInAs).should("be.visible");
    },
    {
      // Vérifie que la session restaurée est toujours valide
      validate() {
        cy.visit("/");
        cy.get(HeaderLocators.loggedInAs).should("be.visible");
      },
    }
  );
});

// ---------------------------------------------------------------------
// Comptes jetables par l'API (séance 2, bonus)
// API 11 et 12 : https://automationexercise.com/api_list
// ---------------------------------------------------------------------

// cy.createAccountByApi(u) : crée un compte sans passer par l'interface.
// "u" = utilisateur au format de register-data.json (voir support/testUser.js) ;
// la commande le convertit au format de l'API.
Cypress.Commands.add("createAccountByApi", (u) => {
  const body = toApiAccount(u);
  cy.request({ method: "POST", url: "/api/createAccount", form: true, body, log: false })
    .its("body")
    .should("contain", "User created!");
});

// cy.deleteAccountByApi(email, password) : supprime le compte
Cypress.Commands.add("deleteAccountByApi", (email, password) => {
  cy.request({
    method: "DELETE",
    url: "/api/deleteAccount",
    form: true,
    body: { email, password },
    log: false,
  })
    .its("body")
    .should("contain", "Account deleted!");
});

// ---------------------------------------------------------------------
// API (tests d'API, semaine 3 — QAP-69)
// ---------------------------------------------------------------------
// cy.api(method, url, body) : appelle l'API du site et renvoie { status, body }
// - form: true              → paramètres envoyés comme un formulaire (ce qu'attend ce site)
// - failOnStatusCode: false → on veut TESTER les erreurs, pas que Cypress s'arrête dessus
// - le corps est converti en objet s'il arrive en texte (ce site renvoie du texte)
// Note QA : ce site répond toujours HTTP 200, le vrai code est dans body.responseCode
Cypress.Commands.add("api", (method, url, body) => {
  return cy
    .request({ method, url, form: true, body, failOnStatusCode: false })
    .then((res) => ({
      status: res.status,
      body: typeof res.body === "string" ? JSON.parse(res.body) : res.body,
    }));
});
