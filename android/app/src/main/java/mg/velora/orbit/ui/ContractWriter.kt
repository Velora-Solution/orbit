package mg.velora.orbit.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.text.input.KeyboardType
import mg.velora.orbit.data.Snapshot
import mg.velora.orbit.data.str
import org.json.JSONObject

// ───────────────────────── Rédaction automatique du contrat ─────────────────────────
//
// Le texte est assemblé à partir d'une bibliothèque de clauses (droit malgache) : chaque option peut être
// activée, modifiée ou supprimée. Références légales utilisées (textes officiels, Assemblée nationale / OMPI) :
//  • Loi n° 66-003 du 2 juillet 1966 sur la théorie générale des obligations (modifiée par la loi n° 2015-036) ;
//  • Loi n° 94-036 du 18 septembre 1995 sur la propriété littéraire et artistique (OMDA) ;
//  • Loi n° 2014-038 sur la protection des données à caractère personnel ;
//  • Loi n° 2014-024 sur les transactions électroniques et loi n° 2014-025 sur la signature électronique.
// Ce n'est pas un conseil juridique : à faire relire par un juriste pour les contrats importants.

enum class Kind2(val label: String, val livrables: List<String>) {
    SITE("Site web vitrine", listOf("Conception graphique (maquettes) et intégration responsive", "Pages et contenus fournis par le Client", "Formulaire de contact et référencement de base (SEO)")),
    ECOM("Boutique en ligne / e-commerce", listOf("Conception graphique et intégration responsive", "Catalogue produits, panier et commandes", "Paiement en ligne (mobile money / carte selon accord)", "Espace d'administration pour le Client")),
    MOBILE("Application mobile", listOf("Conception de l'interface (UI/UX)", "Développement de l'application Android / iOS", "Publication sur les magasins d'applications (si convenu)")),
    LOGICIEL("Logiciel / application web sur mesure", listOf("Analyse des besoins et cahier des charges", "Développement des fonctionnalités convenues", "Tests, recette et mise en production")),
    DESIGN("Identité visuelle / design graphique", listOf("Logo et déclinaisons", "Charte graphique", "Fichiers sources et exports (formats courants)")),
    AUTRE("Prestation de services", listOf("Prestations décrites au présent contrat")),
}

fun detectKind(projectName: String): Kind2 {
    val n = projectName.lowercase()
    return when {
        listOf("boutique", "e-commerce", "ecommerce", "shop", "vanille", "store").any { n.contains(it) } -> Kind2.ECOM
        listOf("mobile", "android", "ios", "appli").any { n.contains(it) } -> Kind2.MOBILE
        listOf("logo", "charte", "identité", "identite", "branding", "design", "affiche").any { n.contains(it) } -> Kind2.DESIGN
        listOf("site", "web", "vitrine", "landing", "wordpress", "blog").any { n.contains(it) } -> Kind2.SITE
        listOf("logiciel", "application", "plateforme", "erp", "crm", "gestion", "api", "dashboard").any { n.contains(it) } -> Kind2.LOGICIEL
        else -> Kind2.AUTRE
    }
}

enum class SourceCode(val label: String) {
    NONE("Non livré (livrables compilés / mis en ligne uniquement)"),
    FULL_PAYMENT("Livré après paiement intégral"),
    DELIVERY("Livré avec la livraison finale"),
}

class WriterOptions(
    var kind: Kind2 = Kind2.AUTRE,
    var livrables: String = "",
    var delaiJours: String = "30",
    var source: SourceCode = SourceCode.FULL_PAYMENT,
    var revisions: Boolean = true, var revisionsN: String = "2",
    var recette: Boolean = true, var recetteJours: String = "7",
    var penalites: Boolean = true, var penalitesTaux: String = "2",
    var hebergement: Boolean = false, var hebergementMois: String = "12",
    var garantie: Boolean = true, var garantieMois: String = "3",
    var confidentialite: Boolean = true, var confidentialiteAns: String = "3",
    var donnees: Boolean = true,
    var signatureElec: Boolean = true,
    var resiliation: Boolean = true,
    var mediation: Boolean = true,
    var portfolio: Boolean = false,
    var juridiction: String = "Antananarivo",
    var libre: String = "",
)

class Draft(val title: String, val description: String, val terms: String)

fun draftContract(o: WriterOptions, project: String, client: String, biz: String, deliveryDate: String?, cur: String): Draft {
    val P = biz.ifBlank { "le Prestataire" }; val C = client.ifBlank { "le Client" }
    val arts = mutableListOf<Pair<String, String>>()
    fun art(title: String, body: String) { arts += title to body.trim() }
    val delai = deliveryDate?.takeIf { it.isNotBlank() }?.let { "au plus tard le ${frDate(it)}" } ?: "dans un délai de ${o.delaiJours.ifBlank { "30" }} jours calendaires à compter de la réception de l'acompte et des éléments nécessaires fournis par le Client"
    art("Objet", "Le Client confie au Prestataire, qui l'accepte, la réalisation du projet « $project » : ${o.kind.label.lowercase()}.\nLes livrables convenus sont les suivants :\n" + o.livrables.lines().filter { it.isNotBlank() }.joinToString("\n") { "• ${it.trim().removePrefix("•").trim()}" } + "\nToute prestation non listée ci-dessus est hors périmètre et fera l'objet d'un devis ou d'un avenant écrit.")
    art("Délais d'exécution", "Le Prestataire s'engage à livrer les travaux $delai. Ce délai est suspendu de plein droit tant que le Client n'a pas fourni les contenus, accès, informations ou validations nécessaires, ou en cas de retard de paiement d'une échéance. Le Prestataire s'engage à mettre en œuvre les moyens nécessaires pour respecter ce délai.")
    art("Prix et modalités de paiement", "Le prix et son échéancier sont fixés au présent contrat (tableau « Conditions financières »). Les paiements sont réalisés en $cur par virement bancaire, MVola, Orange Money, Airtel Money, espèces contre reçu ou tout autre moyen accepté par écrit par le Prestataire. Chaque échéance est exigible à la date indiquée ; une facture est émise pour chaque tranche. Le Prestataire peut suspendre ses travaux en cas de non-paiement après mise en demeure restée sans effet." + if (o.penalites) "\nTout retard de paiement entraîne, sans mise en demeure préalable, l'application d'une pénalité de ${o.penalitesTaux.ifBlank { "2" }} % par mois de retard sur les sommes dues, à titre de clause pénale, dans les limites permises par la loi (loi n° 66-003 du 2 juillet 1966 sur la théorie générale des obligations)." else "")
    art("Obligations des parties", "Le Prestataire exécute sa mission avec diligence et selon les règles de l'art, dans le cadre d'une obligation de moyens. Le Client s'engage à collaborer activement : fournir en temps utile textes, images, accès et décisions, désigner un interlocuteur unique et régler les sommes dues aux échéances convenues. Le Client garantit détenir les droits sur les contenus qu'il transmet.")
    if (o.recette) art("Livraison et recette", "À la livraison, le Client dispose de ${o.recetteJours.ifBlank { "7" }} jours calendaires pour vérifier la conformité des livrables et formuler ses réserves par écrit. Passé ce délai sans réserve motivée, les livrables sont réputés acceptés. Les anomalies reconnues non conformes au cahier des charges sont corrigées sans frais supplémentaires.")
    if (o.revisions) art("Modifications et révisions", "Le prix comprend ${o.revisionsN.ifBlank { "2" }} série(s) de modifications sur les maquettes ou livrables. Toute modification supplémentaire ou changement de périmètre demandé après validation fera l'objet d'un devis complémentaire accepté par écrit.")
    val sourceTxt = when (o.source) {
        SourceCode.NONE -> "Le code source n'est pas livré au Client. Le Prestataire conserve le code source ; le Client reçoit les livrables compilés ou mis en ligne, ainsi qu'une licence d'utilisation non exclusive, pour la durée de protection des droits, limitée à ses besoins propres. Une livraison du code source pourra faire l'objet d'un avenant et d'un prix distinct."
        SourceCode.FULL_PAYMENT -> "Le code source est remis au Client dans un délai de 8 jours suivant le paiement intégral du prix. Jusqu'à cette date, le Client ne dispose que d'un droit d'usage des livrables."
        SourceCode.DELIVERY -> "Le code source est remis au Client avec la livraison finale des livrables, sous réserve du paiement intégral du prix à la date prévue."
    }
    art("Propriété intellectuelle", "Les droits d'auteur sur les livrables sont régis par la loi n° 94-036 du 18 septembre 1995 sur la propriété littéraire et artistique. Sous réserve du paiement intégral du prix, le Prestataire cède au Client, à titre non exclusif sauf stipulation contraire, les droits d'exploitation sur les livrables spécifiquement développés pour le Client, pour les besoins du projet, pour la durée légale de protection et pour le territoire de Madagascar et à l'étranger. Jusqu'au paiement intégral, le Prestataire reste titulaire de tous les droits.\n$sourceTxt\nLes composants tiers, bibliothèques et logiciels libres restent soumis à leurs licences propres. Le Prestataire conserve la libre réutilisation de son savoir-faire, de ses outils et de ses composants génériques." + if (o.portfolio) "\nLe Prestataire est autorisé à citer le projet et le nom du Client à titre de référence commerciale, sauf opposition écrite du Client." else "")
    if (o.hebergement || o.garantie) art("Hébergement, maintenance et garantie", listOfNotNull(
        if (o.hebergement) "L'hébergement et la gestion technique sont inclus pendant ${o.hebergementMois.ifBlank { "12" }} mois à compter de la mise en ligne ; le nom de domaine est enregistré au nom du Client, qui en reste propriétaire. Au-delà, leur renouvellement est à la charge du Client." else null,
        if (o.garantie) "Le Prestataire garantit la correction gratuite des anomalies signalées dans les ${o.garantieMois.ifBlank { "3" }} mois suivant la livraison, à l'exclusion des évolutions, des interventions de tiers sur le livrable et des pannes liées à l'hébergeur ou à des services externes." else null,
    ).joinToString("\n"))
    if (o.confidentialite) art("Confidentialité", "Chaque partie s'engage à garder confidentielles les informations non publiques de l'autre partie dont elle a connaissance à l'occasion du contrat, pendant sa durée et ${o.confidentialiteAns.ifBlank { "3" }} ans après son terme, et à ne les utiliser que pour l'exécution du contrat.")
    if (o.donnees) art("Données personnelles", "Chaque partie respecte la loi n° 2014-038 sur la protection des données à caractère personnel. Lorsque le Prestataire traite des données personnelles pour le compte du Client, il ne les utilise que pour l'exécution du contrat, en assure la sécurité et les supprime ou les restitue à la fin de sa mission. Le Client demeure responsable de la licéité de la collecte et de l'information des personnes concernées.")
    art("Responsabilité et force majeure", "La responsabilité du Prestataire est limitée aux dommages directs et prévisibles et ne peut excéder le montant des sommes effectivement perçues au titre du contrat. Aucune partie n'est responsable d'un manquement causé par un cas de force majeure (événement imprévisible, irrésistible et extérieur : catastrophe naturelle, coupure générale d'électricité ou de réseau, décision des autorités…). Si l'empêchement dépasse 30 jours, chaque partie peut résilier le contrat par écrit, les travaux effectués restant dus.")
    if (o.resiliation) art("Résiliation", "En cas de manquement grave d'une partie à ses obligations, non réparé dans les 8 jours suivant une mise en demeure par écrit, l'autre partie peut résoudre le contrat de plein droit, sans préjudice de dommages-intérêts. En cas de résiliation à l'initiative du Client sans faute du Prestataire, les travaux réalisés jusqu'à la date de résiliation restent dus, ainsi que les acomptes versés qui demeurent acquis au Prestataire.")
    if (o.signatureElec) art("Communications et signature électronique", "Les parties conviennent que les échanges (e-mail, messagerie) valent écrit. Le présent contrat peut être signé de manière électronique et en plusieurs exemplaires ; la signature électronique a la même valeur que la signature manuscrite dans les conditions des lois n° 2014-024 sur les transactions électroniques et n° 2014-025 sur la signature électronique, et de la loi n° 2015-036 modifiant la loi n° 66-003.")
    art("Droit applicable et règlement des litiges", "Le contrat est soumis au droit malgache." + (if (o.mediation) " En cas de différend, les parties s'efforcent de le résoudre à l'amiable par négociation, voire médiation, dans un délai de 30 jours à compter de la notification écrite du litige. " else " ") + "À défaut d'accord, le litige est porté devant les juridictions compétentes de ${o.juridiction.ifBlank { "Antananarivo" }}.")
    art("Dispositions générales", "Le présent contrat exprime l'intégralité de l'accord des parties et remplace tout accord antérieur sur le même objet. Toute modification doit faire l'objet d'un avenant écrit et signé. Si une clause est déclarée nulle, les autres demeurent applicables. Les parties élisent domicile à leurs adresses respectives indiquées en tête du contrat." )
    if (o.libre.isNotBlank()) art("Clauses particulières", o.libre.trim())
    val terms = arts.mapIndexed { i, (t, b) -> "Article ${i + 1} – $t\n$b" }.joinToString("\n\n")
    val desc = "Prestation : ${o.kind.label} — projet « $project », pour $C par $P.\nLivrables : " + o.livrables.lines().filter { it.isNotBlank() }.joinToString(" ; ") { it.trim().removePrefix("•").trim() } + "."
    return Draft("Contrat de prestation — $project", desc, terms)
}

// ───────────────────────── Interface ─────────────────────────

/** Assistant de rédaction : l'utilisateur choisit les options, le texte du contrat est généré à partir du projet. */
@Composable
fun ContractWizard(vm: mg.velora.orbit.AppViewModel, snap: Snapshot, projectId: String, clientId: String, deliveryDate: String?, onApply: (Draft) -> Unit, onClose: () -> Unit) {
    val project = snap.row("projects", projectId)
    val projectName = project?.str("name").orEmpty()
    val client = snap.row("clients", clientId.ifBlank { project?.str("client_id").orEmpty() })?.str("name").orEmpty()
    val biz = vm.meta?.str("business_name").orEmpty().ifBlank { vm.session?.name.orEmpty() }
    val o = remember { WriterOptions().also { it.kind = detectKind(projectName); it.livrables = it.kind.livrables.joinToString("\n") } }
    var rev by remember { mutableStateOf(0) } // force la recomposition après changement de l'objet mutable
    fun touch() { rev++ }
    @Suppress("UNUSED_EXPRESSION") rev
    FullDialog("Rédiger le contrat", onClose, footer = {
        PrimaryButton("Générer et insérer dans le contrat") { onApply(draftContract(o, projectName.ifBlank { "Projet" }, client, biz, deliveryDate, vm.session?.currency ?: "MGA")) }
    }) {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(
                if (projectName.isBlank()) "Choisissez d'abord un projet dans le contrat pour que le texte soit adapté." else "Projet : $projectName" + if (client.isNotBlank()) " · Client : $client" else "",
                fontSize = 13.sp, color = Palette.Muted,
            )
            Picker("Type de prestation (détecté d'après le projet)", o.kind.label, Kind2.entries.map { it.name to it.label }, { v -> o.kind = Kind2.valueOf(v); o.livrables = o.kind.livrables.joinToString("\n"); touch() })
            OField("Livrables (une ligne par livrable, modifiable)", o.livrables, { o.livrables = it; touch() }, multiline = true)
            if (deliveryDate.isNullOrBlank()) OField("Délai de livraison (jours)", o.delaiJours, { o.delaiJours = it; touch() }, keyboard = KeyboardType.Number)
            else Text("Livraison : ${frDate(deliveryDate)} (date du contrat)", fontSize = 13.sp, color = Palette.Muted)
            Picker("Code source", o.source.label, SourceCode.entries.map { it.name to it.label }, { v -> o.source = SourceCode.valueOf(v); touch() })
            OptionRow("Révisions incluses", o.revisions, { o.revisions = it; touch() }) { OField("Nombre de séries de modifications", o.revisionsN, { o.revisionsN = it; touch() }, keyboard = KeyboardType.Number) }
            OptionRow("Recette (validation par le client)", o.recette, { o.recette = it; touch() }) { OField("Jours pour valider", o.recetteJours, { o.recetteJours = it; touch() }, keyboard = KeyboardType.Number) }
            OptionRow("Pénalités de retard de paiement", o.penalites, { o.penalites = it; touch() }) { OField("Taux par mois (%)", o.penalitesTaux, { o.penalitesTaux = it; touch() }, keyboard = KeyboardType.Decimal) }
            OptionRow("Hébergement inclus", o.hebergement, { o.hebergement = it; touch() }) { OField("Durée (mois)", o.hebergementMois, { o.hebergementMois = it; touch() }, keyboard = KeyboardType.Number) }
            OptionRow("Garantie / correction gratuite", o.garantie, { o.garantie = it; touch() }) { OField("Durée (mois)", o.garantieMois, { o.garantieMois = it; touch() }, keyboard = KeyboardType.Number) }
            OptionRow("Confidentialité", o.confidentialite, { o.confidentialite = it; touch() }) { OField("Durée après la fin (ans)", o.confidentialiteAns, { o.confidentialiteAns = it; touch() }, keyboard = KeyboardType.Number) }
            OptionRow("Protection des données personnelles", o.donnees, { o.donnees = it; touch() })
            OptionRow("Signature électronique et échanges écrits", o.signatureElec, { o.signatureElec = it; touch() })
            OptionRow("Résiliation et mise en demeure", o.resiliation, { o.resiliation = it; touch() })
            OptionRow("Médiation amiable avant tribunal", o.mediation, { o.mediation = it; touch() })
            OptionRow("Droit de citer le projet en référence", o.portfolio, { o.portfolio = it; touch() })
            OField("Tribunal compétent (ville)", o.juridiction, { o.juridiction = it; touch() })
            OField("Clauses particulières (facultatif)", o.libre, { o.libre = it; touch() }, multiline = true, hint = "Ex. Le Client fournit les photos des produits avant le 15…")
            Text("Texte généré d'après la bibliothèque de clauses (lois n° 66-003, 94-036, 2014-038, 2014-024, 2014-025). Vous pourrez encore le modifier. Pour les contrats importants, faites-le relire par un juriste.", fontSize = 12.sp, color = Palette.Muted)
        }
    }
}

@Composable
private fun OptionRow(title: String, on: Boolean, onChange: (Boolean) -> Unit, params: (@Composable () -> Unit)? = null) {
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Palette.Card).padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
            Text(title, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, modifier = Modifier.weight(1f))
            Switch(on, onChange, colors = SwitchDefaults.colors(checkedTrackColor = Palette.Ink, checkedThumbColor = Palette.OnInk))
        }
        if (on && params != null) params()
    }
}
