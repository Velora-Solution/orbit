package mg.velora.orbit.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.ui.draw.shadow
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.horizontalScroll
import java.util.Locale
import mg.velora.orbit.data.money
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.MoreHoriz
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import mg.velora.orbit.AppViewModel
import mg.velora.orbit.data.ENTITIES
import mg.velora.orbit.data.FT
import mg.velora.orbit.data.FieldDef
import mg.velora.orbit.data.Snapshot
import mg.velora.orbit.data.str
import mg.velora.orbit.data.hhmm
import mg.velora.orbit.data.minutes
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

// ───────────── Briques communes ─────────────

/** Fenêtre plein écran avec titre, bouton fermer et pied de page fixe (« Enregistrer »). */
@Composable
fun FullDialog(title: String, onClose: () -> Unit, footer: @Composable () -> Unit, content: @Composable () -> Unit) {
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
        Column(Modifier.fillMaxSize().background(Palette.Bg).windowInsetsPadding(WindowInsets.statusBars).imePadding()) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(title, fontSize = 24.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f).padding(end = 12.dp))
                CircleButton(Icons.Rounded.Close, "Fermer", onClose)
            }
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp)) {
                Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(32.dp)).background(Palette.Card).padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) { content() }
                VSpace(16.dp)
            }
            Box(Modifier.fillMaxWidth().shadow(6.dp, RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp)).clip(RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp)).background(Palette.Card).padding(16.dp).windowInsetsPadding(WindowInsets.navigationBars)) { footer() }
        }
    }
}

@Composable
fun PrimaryButton(text: String, enabled: Boolean = true, danger: Boolean = false, modifier: Modifier = Modifier, onClick: () -> Unit) {
    val bg = if (danger) Palette.Red else Palette.Ink
    Box(
        modifier.fillMaxWidth().height(52.dp).clip(RoundedCornerShape(50)).background(if (enabled) bg else bg.copy(alpha = 0.35f)).clickable(enabled = enabled, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) { Text(text, color = Palette.OnInk, fontSize = 16.sp, fontWeight = FontWeight.SemiBold) }
}

@Composable
fun SoftButton(text: String, modifier: Modifier = Modifier, danger: Boolean = false, onClick: () -> Unit) {
    Box(
        modifier.heightIn(min = 40.dp).clip(RoundedCornerShape(50)).background(if (danger) Palette.Red.copy(alpha = 0.1f) else Palette.Soft2).clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 9.dp),
        contentAlignment = Alignment.Center,
    ) { Text(text, fontSize = 14.sp, color = if (danger) Palette.Red else Palette.Ink, fontWeight = FontWeight.SemiBold) }
}

@Composable
fun Tag(text: String, color: Color = Palette.Muted) {
    Row(
        Modifier.clip(RoundedCornerShape(50)).background(color.copy(alpha = 0.12f)).padding(horizontal = 10.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(Modifier.size(6.dp).clip(CircleShape).background(color))
        Text(text, fontSize = 12.sp, color = color, fontWeight = FontWeight.SemiBold, maxLines = 1)
    }
}

fun statusColor(s: String?): Color = when (s) {
    "paid", "done", "completed", "signed", "accepted" -> Palette.Green
    "cancelled", "rejected" -> Palette.Red
    "partial", "doing", "sent", "pending", "active" -> Palette.Blue
    "unpaid" -> Palette.Orange
    else -> Palette.Muted
}

@Composable
fun OField(label: String, value: String, onChange: (String) -> Unit, modifier: Modifier = Modifier, keyboard: KeyboardType = KeyboardType.Text, multiline: Boolean = false, hint: String? = null) {
    Column(modifier) {
        Text(label, fontSize = 12.sp, color = Palette.Muted, modifier = Modifier.padding(start = 4.dp, bottom = 4.dp))
        Box(Modifier.fillMaxWidth().heightIn(min = 52.dp).clip(RoundedCornerShape(20.dp)).background(Palette.Soft).border(1.dp, Palette.Line, RoundedCornerShape(20.dp)).padding(horizontal = 16.dp, vertical = 14.dp), contentAlignment = Alignment.CenterStart) {
            BasicTextField(
                value = value, onValueChange = onChange, singleLine = !multiline, minLines = if (multiline) 3 else 1,
                textStyle = TextStyle(fontSize = 16.sp, color = Palette.Ink), cursorBrush = SolidColor(Palette.Ink),
                keyboardOptions = KeyboardOptions(keyboardType = keyboard),
                modifier = Modifier.fillMaxWidth(),
                decorationBox = { inner -> if (value.isEmpty() && hint != null) Text(hint, color = Palette.Muted.copy(alpha = 0.7f), fontSize = 15.sp); inner() },
            )
        }
    }
}

/** Affiche « 1350000 » sous la forme « 1 350 000 » sans toucher à la valeur saisie (le séparateur n'est que visuel). */
internal object ThousandsTransformation : androidx.compose.ui.text.input.VisualTransformation {
    override fun filter(text: androidx.compose.ui.text.AnnotatedString): androidx.compose.ui.text.input.TransformedText {
        val raw = text.text
        val intLen = raw.indexOfFirst { it == '.' || it == ',' }.let { if (it < 0) raw.length else it }
        val out = StringBuilder()
        val map = IntArray(raw.length + 1)
        for (i in raw.indices) {
            if (i < intLen && i > 0 && (intLen - i) % 3 == 0) out.append('\u00A0')
            map[i] = out.length
            out.append(raw[i])
        }
        map[raw.length] = out.length
        val back = IntArray(out.length + 1) { raw.length }
        for (i in raw.indices) back[map[i]] = i
        for (j in out.length - 1 downTo 0) if (back[j] == raw.length && j + 1 <= out.length) back[j] = back[j + 1].let { if (j + 1 <= out.length) it else raw.length }
        return androidx.compose.ui.text.input.TransformedText(androidx.compose.ui.text.AnnotatedString(out.toString()), object : androidx.compose.ui.text.input.OffsetMapping {
            override fun originalToTransformed(offset: Int) = map[offset.coerceIn(0, raw.length)]
            override fun transformedToOriginal(offset: Int) = back[offset.coerceIn(0, out.length)]
        })
    }
}

/** Champ de saisie d'un montant : séparateur de milliers automatique, chiffres et une virgule seulement. */
@Composable
fun MoneyField(label: String, value: String, onChange: (String) -> Unit, modifier: Modifier = Modifier, hint: String? = null) {
    Column(modifier) {
        Text(label, fontSize = 12.sp, color = Palette.Muted, modifier = Modifier.padding(start = 4.dp, bottom = 4.dp))
        Box(Modifier.fillMaxWidth().heightIn(min = 52.dp).clip(RoundedCornerShape(20.dp)).background(Palette.Soft).border(1.dp, Palette.Line, RoundedCornerShape(20.dp)).padding(horizontal = 16.dp, vertical = 14.dp), contentAlignment = Alignment.CenterStart) {
            BasicTextField(
                value = value,
                onValueChange = { v ->
                    var seen = false
                    val clean = buildString { v.forEach { c -> if (c.isDigit()) append(c) else if ((c == '.' || c == ',') && !seen) { seen = true; append(c) } } }
                    val dot = clean.indexOfFirst { it == '.' || it == ',' }
                    onChange(if (dot >= 0 && clean.length - dot > 3) clean.take(dot + 3) else clean)
                },
                singleLine = true, visualTransformation = ThousandsTransformation,
                textStyle = TextStyle(fontSize = 16.sp, color = Palette.Ink), cursorBrush = SolidColor(Palette.Ink),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                modifier = Modifier.fillMaxWidth(),
                decorationBox = { inner -> if (value.isEmpty() && hint != null) Text(hint, color = Palette.Muted.copy(alpha = 0.7f), fontSize = 15.sp); inner() },
            )
        }
    }
}

@Composable
fun Picker(label: String, display: String, options: List<Pair<String, String>>, onPick: (String) -> Unit, modifier: Modifier = Modifier, allowNone: Boolean = false, extra: (@Composable () -> Unit)? = null) {
    var open by remember { mutableStateOf(false) }
    Column(modifier) {
        Text(label, fontSize = 12.sp, color = Palette.Muted, modifier = Modifier.padding(start = 4.dp, bottom = 4.dp))
        Box {
            Row(Modifier.fillMaxWidth().height(52.dp).clip(RoundedCornerShape(20.dp)).background(Palette.Soft).border(1.dp, Palette.Line, RoundedCornerShape(20.dp)).clickable { open = true }.padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(display.ifBlank { "—" }, fontSize = 16.sp, color = if (display.isBlank()) Palette.Muted else Palette.Ink, modifier = Modifier.weight(1f), maxLines = 1)
                Icon(Icons.Rounded.KeyboardArrowDown, null, tint = Palette.Muted, modifier = Modifier.size(22.dp))
            }
            DropdownMenu(expanded = open, onDismissRequest = { open = false }, containerColor = Palette.Card) {
                if (allowNone) DropdownMenuItem(text = { Text("— Aucun —", color = Palette.Muted) }, onClick = { onPick(""); open = false })
                options.forEach { (v, l) -> DropdownMenuItem(text = { Text(l, color = Palette.Ink) }, onClick = { onPick(v); open = false }) }
            }
        }
        extra?.invoke()
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TimeField(label: String, value: String, onChange: (String) -> Unit, modifier: Modifier = Modifier) {
    var open by remember { mutableStateOf(false) }
    Column(modifier) {
        Text(label, fontSize = 12.sp, color = Palette.Muted, modifier = Modifier.padding(start = 4.dp, bottom = 4.dp))
        Row(Modifier.fillMaxWidth().height(52.dp).clip(RoundedCornerShape(20.dp)).background(Palette.Soft).border(1.dp, Palette.Line, RoundedCornerShape(20.dp)).clickable { open = true }.padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(if (value.isBlank()) "Choisir l'heure" else value, fontSize = 16.sp, color = if (value.isBlank()) Palette.Muted else Palette.Ink, modifier = Modifier.weight(1f))
            if (value.isNotBlank()) Icon(Icons.Rounded.Close, "Effacer l'heure", tint = Palette.Muted, modifier = Modifier.clip(CircleShape).clickable { onChange("") }.padding(13.dp).size(22.dp))
        }
    }
    if (open) {
        val m = minutes(value) ?: 9 * 60
        val st = androidx.compose.material3.rememberTimePickerState(initialHour = m / 60, initialMinute = m % 60, is24Hour = true)
        androidx.compose.material3.AlertDialog(
            onDismissRequest = { open = false }, containerColor = Palette.Card, shape = RoundedCornerShape(32.dp),
            confirmButton = { TextButton({ onChange(hhmm(st.hour * 60 + st.minute)); open = false }) { Text("OK") } },
            dismissButton = { TextButton({ open = false }) { Text("Annuler") } },
            text = { androidx.compose.material3.TimePicker(st) },
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DateField(label: String, value: String, onChange: (String) -> Unit, modifier: Modifier = Modifier) {
    var open by remember { mutableStateOf(false) }
    Column(modifier) {
        Text(label, fontSize = 12.sp, color = Palette.Muted, modifier = Modifier.padding(start = 4.dp, bottom = 4.dp))
        Row(Modifier.fillMaxWidth().height(52.dp).clip(RoundedCornerShape(20.dp)).background(Palette.Soft).border(1.dp, Palette.Line, RoundedCornerShape(20.dp)).clickable { open = true }.padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(if (value.isBlank()) "Choisir une date" else frDate(value), fontSize = 16.sp, color = if (value.isBlank()) Palette.Muted else Palette.Ink, modifier = Modifier.weight(1f))
            if (value.isNotBlank()) Icon(Icons.Rounded.Close, "Effacer la date", tint = Palette.Muted, modifier = Modifier.clip(CircleShape).clickable { onChange("") }.padding(13.dp).size(22.dp))
        }
    }
    if (open) {
        val initial = runCatching { LocalDate.parse(value).atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli() }.getOrNull()
        val st = rememberDatePickerState(initialSelectedDateMillis = initial)
        DatePickerDialog(
            onDismissRequest = { open = false }, colors = androidx.compose.material3.DatePickerDefaults.colors(containerColor = Palette.Card),
            confirmButton = { TextButton({ st.selectedDateMillis?.let { onChange(Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate().toString()) }; open = false }) { Text("OK") } },
            dismissButton = { TextButton({ open = false }) { Text("Annuler") } },
        ) { DatePicker(st) }
    }
}

fun frDate(iso: String): String = runCatching {
    val d = LocalDate.parse(iso.take(10))
    "%02d/%02d/%04d".format(d.dayOfMonth, d.monthValue, d.year)
}.getOrDefault(iso)

private fun numText(v: Any?): String {
    val d = when (v) { null, JSONObject.NULL -> return ""; is Number -> v.toDouble(); else -> v.toString().toDoubleOrNull() ?: return v.toString() }
    return if (d == Math.floor(d) && Math.abs(d) < 1e12) d.toLong().toString() else d.toString()
}

fun refLabel(table: String, r: JSONObject): String = when (table) {
    "clients" -> r.str("name").orEmpty() + (r.str("company")?.takeIf { it.isNotBlank() }?.let { " · $it" } ?: "")
    "projects" -> r.str("name").orEmpty()
    "contracts" -> r.str("title").orEmpty()
    else -> r.str("name") ?: r.str("title") ?: r.str("number").orEmpty()
}

private class Line(var desc: String = "", var qty: String = "1", var price: String = "") 
private class Step(var label: String = "", var amount: String = "", var due: String = "")

// ───────────── Formulaire générique ─────────────

/**
 * Formulaire de création / modification d'une fiche. [presets] pré-remplit des champs (ex. projet d'une nouvelle tâche).
 * L'enregistrement passe par le serveur (numérotation, total des lignes, échéancier…) comme sur le site.
 */
@Composable
fun EntityFormDialog(vm: AppViewModel, snap: Snapshot, table: String, record: JSONObject?, presets: Map<String, String> = emptyMap(), onClose: () -> Unit, onSaved: (String?) -> Unit = {}) {
    val def = ENTITIES.getValue(table)
    val vals = remember { mutableStateOf(mapOf<String, Any?>()) }
    val texts = remember {
        mutableStateOf(def.fields.associate { f ->
            f.name to when {
                f.type == FT.ITEMS || f.type == FT.SCHEDULE -> ""
                f.type == FT.CHECKBOX -> ""
                record != null && record.has(f.name) && !record.isNull(f.name) -> if (f.type == FT.NUMBER) numText(record.get(f.name)) else record.optString(f.name).take(if (f.type == FT.DATE) 10 else if (f.type == FT.TIME) 5 else 5000)
                presets.containsKey(f.name) -> presets.getValue(f.name)
                f.default != null && record == null -> if (f.type == FT.NUMBER) numText(f.default) else f.default.toString()
                else -> ""
            }
        })
    }
    val checks = remember { mutableStateOf(def.fields.filter { it.type == FT.CHECKBOX }.associate { f -> f.name to (if (record != null) record.optBoolean(f.name, false) else f.default == true) }) }
    val lines = remember {
        mutableStateListOf<Line>().also { l ->
            record?.optJSONArray("items")?.let { a -> for (i in 0 until a.length()) a.optJSONObject(i)?.let { l += Line(it.optString("description"), numText(it.opt("qty")), numText(it.opt("price"))) } }
        }
    }
    val steps = remember {
        mutableStateListOf<Step>().also { l ->
            record?.optJSONArray("schedule")?.let { a -> for (i in 0 until a.length()) a.optJSONObject(i)?.let { l += Step(it.optString("label"), numText(it.opt("amount")), it.str("due_date").orEmpty().take(10)) } }
        }
    }
    var error by remember { mutableStateOf<String?>(null) }
    var newCat by remember { mutableStateOf<Set<String>>(emptySet()) }

    fun t(name: String) = texts.value[name].orEmpty()
    fun set(name: String, v: String) { texts.value = texts.value + (name to v) }
    val hasLines = lines.any { it.desc.isNotBlank() || (it.price.toDoubleOrNull() ?: 0.0) != 0.0 }
    val hasSteps = steps.any { (it.amount.toDoubleOrNull() ?: 0.0) > 0 }

    fun submit() {
        val missing = def.fields.firstOrNull { it.required && t(it.name).isBlank() }
        if (missing != null) { error = "Renseignez « ${missing.label} »."; return }
        val values = JSONObject()
        def.fields.forEach { f ->
            when (f.type) {
                FT.CHECKBOX -> values.put(f.name, checks.value[f.name] == true)
                FT.TIME -> if (t(f.name).isNotBlank() || record?.has(f.name) == true) values.put(f.name, t(f.name).ifBlank { JSONObject.NULL })
                FT.NUMBER -> values.put(f.name, t(f.name).replace(",", ".").replace(" ", "").toDoubleOrNull() ?: (f.default ?: 0))
                FT.ITEMS -> values.put(f.name, JSONArray().also { a -> lines.filter { it.desc.isNotBlank() || (it.price.toDoubleOrNull() ?: 0.0) != 0.0 }.forEach { a.put(JSONObject().put("description", it.desc.trim()).put("qty", it.qty.toDoubleOrNull() ?: 1.0).put("price", it.price.replace(",", ".").toDoubleOrNull() ?: 0.0)) } })
                FT.SCHEDULE -> values.put(f.name, JSONArray().also { a -> steps.filter { (it.amount.replace(",", ".").toDoubleOrNull() ?: 0.0) > 0 }.forEach { a.put(JSONObject().put("label", it.label.trim()).put("amount", it.amount.replace(",", ".").toDouble()).put("due_date", it.due.ifBlank { JSONObject.NULL })) } })
                else -> values.put(f.name, t(f.name).trim().ifBlank { JSONObject.NULL })
            }
        }
        val body = JSONObject().put("op", "save").put("entity", table).put("values", values)
        if (record != null) body.put("id", record.getString("id"))
        error = null
        vm.act(body, success = if (record == null) "Ajouté." else "Modifications enregistrées.", fail = { error = it }) { r -> onSaved(r.str("id")); onClose() }
    }

    FullDialog(
        title = (if (record == null) "Nouveau · " else "Modifier · ") + def.singular,
        onClose = onClose,
        footer = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                error?.let { Text(it, color = Palette.Red, fontSize = 14.sp) }
                PrimaryButton(if (vm.acting) "Enregistrement…" else "Enregistrer", enabled = !vm.acting) { submit() }
            }
        },
    ) {
        if (table == "contracts") {
            var wiz by remember { mutableStateOf(false) }
            SoftButton("✍ Rédiger le contrat automatiquement") { wiz = true }
            if (wiz) ContractWizard(vm, snap, t("project_id"), t("client_id"), t("delivery_date").ifBlank { null }, { d ->
                if (t("title").isBlank()) set("title", d.title)
                set("description", d.description); set("terms", d.terms); wiz = false
            }, { wiz = false })
        }
        def.fields.forEach { f ->
            // Le montant est calculé automatiquement quand des lignes ou un échéancier sont saisis.
            val locked = (f.name == "amount" && table == "invoices" && hasLines) || ((f.name == "total_amount" || f.name == "deposit_amount") && hasSteps)
            when (f.type) {
                FT.TEXT -> OField(f.label + if (f.required) " *" else "", t(f.name), { set(f.name, it) }, keyboard = if (f.name == "email") KeyboardType.Email else if (f.name == "phone") KeyboardType.Phone else KeyboardType.Text)
                FT.TEXTAREA -> OField(f.label, t(f.name), { set(f.name, it) }, multiline = true, hint = f.hint)
                FT.NUMBER -> if (locked) Column { Text(f.label, fontSize = 12.sp, color = Palette.Muted, modifier = Modifier.padding(start = 4.dp)); Text("Calculé automatiquement à l'enregistrement", fontSize = 14.sp, color = Palette.Muted, modifier = Modifier.padding(start = 4.dp, top = 6.dp)) }
                else if (f.money) MoneyField(f.label + if (f.required) " *" else "", t(f.name), { set(f.name, it) })
                else OField(f.label + if (f.required) " *" else "", t(f.name), { set(f.name, it) }, keyboard = KeyboardType.Decimal)
                FT.DATE -> DateField(f.label, t(f.name), { set(f.name, it) })
                FT.TIME -> TimeField(f.label, t(f.name), { set(f.name, it) })
                FT.SELECT -> {
                    val opts = f.options + newCat.filter { c -> f.options.none { it.first == c } }.map { it to it }
                    val cur = t(f.name)
                    val display = opts.firstOrNull { it.first == cur }?.second ?: cur
                    var custom by remember { mutableStateOf(false) }
                    Picker(f.label, display, if (f.custom) opts + ("__new" to "＋ Nouvelle catégorie…") else opts, { v -> if (v == "__new") custom = true else set(f.name, v) }) {
                        if (custom) OField("Nom de la catégorie", t(f.name).takeIf { c -> opts.none { it.first == c } } ?: "", { set(f.name, it); newCat = newCat + it }, Modifier.padding(top = 8.dp))
                    }
                }
                FT.REF -> {
                    val opts = snap.rows(f.ref!!).map { it.getString("id") to refLabel(f.ref, it) }
                    Picker(f.label + if (f.required) " *" else "", opts.firstOrNull { it.first == t(f.name) }?.second.orEmpty(), opts, { set(f.name, it) }, allowNone = !f.required)
                }
                FT.CHECKBOX -> Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Palette.Soft).padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(f.label, fontSize = 15.sp, color = Palette.Ink, modifier = Modifier.weight(1f).padding(end = 12.dp))
                    Switch(checked = checks.value[f.name] == true, onCheckedChange = { checks.value = checks.value + (f.name to it) })
                }
                FT.ITEMS -> Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(f.label, fontSize = 12.sp, color = Palette.Muted, modifier = Modifier.padding(start = 4.dp))
                    lines.forEachIndexed { i, l ->
                        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Palette.Bg).padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            var d by remember(l) { mutableStateOf(l.desc) }; var q by remember(l) { mutableStateOf(l.qty) }; var p by remember(l) { mutableStateOf(l.price) }
                            OField("Désignation", d, { d = it; l.desc = it })
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.Bottom) {
                                OField("Qté", q, { q = it; l.qty = it }, Modifier.weight(0.6f), KeyboardType.Decimal)
                                MoneyField("Prix unitaire", p, { p = it; l.price = it }, Modifier.weight(1f))
                                Box(Modifier.size(52.dp).clip(CircleShape).clickable { lines.removeAt(i) }, contentAlignment = Alignment.Center) { Icon(Icons.Rounded.Delete, "Supprimer la ligne", tint = Palette.Red) }
                            }
                        }
                    }
                    SoftButton("＋ Ajouter une ligne") { lines += Line() }
                }
                FT.SCHEDULE -> Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(f.label, fontSize = 12.sp, color = Palette.Muted, modifier = Modifier.padding(start = 4.dp))
                    val total = if (hasSteps) steps.sumOf { it.amount.replace(",", ".").toDoubleOrNull() ?: 0.0 } else t("total_amount").replace(",", ".").toDoubleOrNull() ?: 0.0
                    if (total > 0) {
                        Text("Modèles rapides (sur ${money(total, vm.session?.currency ?: "MGA")})", fontSize = 12.sp, color = Palette.Muted, modifier = Modifier.padding(start = 4.dp))
                        Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf(
                                "100 %" to listOf(1.0 to "Paiement total"),
                                "50 / 50" to listOf(0.5 to "Acompte à la signature", 0.5 to "Solde à la livraison"),
                                "30 / 70" to listOf(0.3 to "Acompte à la signature", 0.7 to "Solde à la livraison"),
                                "30 / 40 / 30" to listOf(0.3 to "Acompte à la signature", 0.4 to "Étape intermédiaire", 0.3 to "Solde à la livraison"),
                            ).forEach { (name, parts) ->
                                SoftButton(name) {
                                    var left = total
                                    val made = parts.mapIndexed { k, (pct, label) ->
                                        val v = if (k == parts.lastIndex) left else Math.round(total * pct * 100) / 100.0
                                        left -= v
                                        Step(label, if (v == Math.floor(v)) v.toLong().toString() else "%.2f".format(Locale.US, v))
                                    }
                                    steps.clear(); steps.addAll(made)
                                }
                            }
                        }
                    }
                    steps.forEachIndexed { i, st ->
                        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Palette.Bg).padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            var lb by remember(st) { mutableStateOf(st.label) }; var am by remember(st) { mutableStateOf(st.amount) }; var du by remember(st) { mutableStateOf(st.due) }
                            OField("Libellé (ex. Acompte)", lb, { lb = it; st.label = it })
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.Bottom) {
                                MoneyField("Montant", am, { am = it; st.amount = it }, Modifier.weight(1f))
                                DateField("Échéance", du, { du = it; st.due = it }, Modifier.weight(1f))
                                Box(Modifier.size(52.dp).clip(CircleShape).clickable { steps.removeAt(i) }, contentAlignment = Alignment.Center) { Icon(Icons.Rounded.Delete, "Supprimer la tranche", tint = Palette.Red) }
                            }
                        }
                    }
                    SoftButton("＋ Ajouter une tranche") { steps += Step() }
                }
            }
        }
        vals.value
    }
}

/** Confirmation avant une suppression ou une action irréversible. */
@Composable
fun ConfirmDialog(title: String, text: String, confirm: String, onDismiss: () -> Unit, icon: androidx.compose.ui.graphics.vector.ImageVector = Icons.Rounded.Delete, onConfirm: () -> Unit) {
    Dialog(onDismissRequest = onDismiss) {
        Column(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(32.dp)).background(Palette.Card).padding(22.dp),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Box(Modifier.size(52.dp).clip(CircleShape).background(Palette.Red.copy(alpha = 0.12f)), contentAlignment = Alignment.Center) {
                Icon(icon, null, tint = Palette.Red, modifier = Modifier.size(26.dp))
            }
            Text(title, fontSize = 20.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
            Text(text, fontSize = 15.sp, lineHeight = 21.sp, color = Palette.Muted, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
            VSpace(6.dp)
            PrimaryButton(confirm, danger = true) { onConfirm() }
            Box(Modifier.fillMaxWidth().height(48.dp).clip(RoundedCornerShape(50)).background(Palette.Soft2).clickable(onClick = onDismiss), contentAlignment = Alignment.Center) {
                Text("Annuler", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink)
            }
        }
    }
}

/** Petit encart d'information en tête d'un formulaire. */
@Composable
fun DialogHint(text: String) {
    Text(text, fontSize = 14.sp, lineHeight = 20.sp, color = Palette.Muted, modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Palette.Soft).padding(14.dp))
}

data class MenuAction(val label: String, val danger: Boolean = false, val onClick: () -> Unit)

/** Bouton « ⋯ » : les actions rares ou destructrices (Supprimer, Annuler…) vivent ici, jamais en bouton direct. */
@Composable
fun MoreMenu(vararg actions: MenuAction, modifier: Modifier = Modifier) {
    var open by remember { mutableStateOf(false) }
    Box(modifier) {
        Box(Modifier.size(44.dp).clip(CircleShape).background(Palette.Soft2).clickable(onClickLabel = "Plus d'options") { open = true }, contentAlignment = Alignment.Center) {
            Icon(Icons.Rounded.MoreHoriz, "Plus d'options", tint = Palette.Ink, modifier = Modifier.size(22.dp))
        }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }, containerColor = Palette.Card) {
            actions.forEach { a ->
                DropdownMenuItem(text = { Text(a.label, color = if (a.danger) Palette.Red else Palette.Ink, fontSize = 15.sp) }, onClick = { open = false; a.onClick() })
            }
        }
    }
}
