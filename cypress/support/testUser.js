// Utilisateurs jetables pour les tests qui créent un compte (panier, commande).
// Une seule source de vérité : les données de register-data.json → "newUser".
import registerData from "../fixtures/register-data.json";

// Nouvel utilisateur avec un courriel unique à chaque appel
export const newTestUser = () => ({
  ...registerData.newUser,
  email: `qa.test.${Date.now()}@example.com`,
});

// Convertit un utilisateur (format register-data.json) au format attendu par l'API
// /api/createAccount et /api/updateAccount (noms de paramètres différents)
export const toApiAccount = (u) => ({
  name: u.name,
  email: u.email,
  password: u.password,
  title: u.title,
  birth_date: u.day,
  birth_month: u.month,
  birth_year: u.year,
  firstname: u.firstName,
  lastname: u.lastName,
  company: u.company,
  address1: u.address,
  address2: u.address2,
  country: u.country,
  zipcode: u.zipcode,
  state: u.state,
  city: u.city,
  mobile_number: u.mobile,
});
