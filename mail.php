<?php
/**
 * mail.php — traitement du formulaire de contact, 100% OVH.
 * Reçoit les champs postés en AJAX par js/script.js (initContactForm)
 * et envoie un e-mail via la fonction native mail() de PHP.
 *
 * À FAIRE avant mise en ligne :
 *   1) Remplacer DEST_EMAIL par votre adresse de réception.
 *   2) Remplacer FROM_EMAIL par une adresse "no-reply@votredomaine.fr"
 *      appartenant au même domaine que l'hébergement OVH (important :
 *      certains serveurs OVH rejettent ou filtrent les mails dont
 *      l'expéditeur n'appartient pas au domaine hébergé).
 */

// ---------- Configuration ----------
const DEST_EMAIL = "contact@votredomaine.fr";
const FROM_EMAIL  = "no-reply@votredomaine.fr";
const SITE_NAME   = "Clair-Obscur";

// ---------- En-têtes de réponse ----------
header("Content-Type: application/json; charset=UTF-8");

// N'accepte que les requêtes POST
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode(["ok" => false, "error" => "Méthode non autorisée."]);
    exit;
}

// ---------- Piège à robots ----------
// Le champ "site" doit toujours arriver vide (voir champ caché dans index.html).
if (!empty($_POST["site"])) {
    // On répond "succès" pour ne pas indiquer au robot qu'il a été repéré,
    // mais on n'envoie rien.
    echo json_encode(["ok" => true]);
    exit;
}

// ---------- Récupération et nettoyage des champs ----------
function clean_field(string $key, int $maxLength = 5000): string {
    $value = $_POST[$key] ?? "";
    $value = trim($value);
    $value = str_replace(["\r", "\n"], " ", $value); // évite l'injection d'en-têtes mail
    return mb_substr($value, 0, $maxLength);
}

$name    = clean_field("name", 200);
$email   = trim($_POST["email"] ?? "");
$message = trim($_POST["message"] ?? "");
$message = mb_substr($message, 0, 5000);

// ---------- Validation ----------
$errors = [];

if ($name === "") {
    $errors[] = "Le nom est requis.";
}
if ($email === "" || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $errors[] = "L'adresse e-mail n'est pas valide.";
}
if ($message === "") {
    $errors[] = "Le message ne peut pas être vide.";
}

if (!empty($errors)) {
    http_response_code(422);
    echo json_encode(["ok" => false, "error" => implode(" ", $errors)]);
    exit;
}

// ---------- Construction et envoi de l'e-mail ----------
$subject = "[" . SITE_NAME . "] Nouveau message de " . $name;

$body  = "Nouveau message reçu depuis le formulaire de contact du site.\n\n";
$body .= "Nom     : " . $name . "\n";
$body .= "E-mail  : " . $email . "\n\n";
$body .= "Message :\n" . $message . "\n";

$headers   = [];
$headers[] = "MIME-Version: 1.0";
$headers[] = "Content-Type: text/plain; charset=UTF-8";
$headers[] = "From: " . SITE_NAME . " <" . FROM_EMAIL . ">";
$headers[] = "Reply-To: " . $name . " <" . $email . ">"; // pratique : "répondre" va directement à la personne
$headers[] = "X-Mailer: PHP/" . phpversion();

$sent = mail(DEST_EMAIL, $subject, $body, implode("\r\n", $headers));

if ($sent) {
    echo json_encode(["ok" => true]);
} else {
    http_response_code(500);
    echo json_encode(["ok" => false, "error" => "L'envoi a échoué côté serveur."]);
}
