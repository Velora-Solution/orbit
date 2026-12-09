package mg.velora.orbit.ui

import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ChevronLeft
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.LocalShipping
import androidx.compose.material.icons.rounded.RadioButtonUnchecked
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import mg.velora.orbit.AppViewModel
import mg.velora.orbit.data.Event
import mg.velora.orbit.data.Kind
import mg.velora.orbit.data.Project
import mg.velora.orbit.data.Snapshot
import mg.velora.orbit.data.money
import mg.velora.orbit.data.moneyShort
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import java.time.format.TextStyle as DayStyle
import java.util.Locale

private val FR: Locale = Locale.FRENCH
private val DAY_MONTH = DateTimeFormatter.ofPattern("d MMM", FR)

private fun LocalDate.shortLabel(): String = format(DAY_MONTH).replace(".", "")
private fun LocalDate.weekdayShort(): String = dayOfWeek.getDisplayName(DayStyle.SHORT, FR).replace(".", "").replaceFirstChar { it.uppercase() }
private fun LocalDate.weekdayLong(): String = dayOfWeek.getDisplayName(DayStyle.FULL, FR).replaceFirstChar { it.uppercase() }
private fun YearMonth.label(): String = month.getDisplayName(DayStyle.FULL, FR).replaceFirstChar { it.uppercase() }

private fun plural(n: Int, one: String, many: String = one + "s") = if (n > 1) "$n $many" else "$n $one"

// ────────────────────────────── Connexion ──────────────────────────────

@Composable
fun LoginScreen(vm: AppViewModel) {
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var show by rememberSaveable { mutableStateOf(false) }
    val canSubmit = email.isNotBlank() && password.isNotEmpty() && !vm.busy

    Box(Modifier.fillMaxSize().background(Palette.Hero)) {
        Column(
            Modifier.fillMaxSize().padding(horizontal = 24.dp).androidSystemPadding().imeScrollPadding(),
            verticalArrangement = Arrangement.Center,
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                OrbitMark(Modifier.size(34.dp), Palette.Ink)
                Text("ORBIT", fontSize = 22.sp, fontWeight = FontWeight.Medium, letterSpacing = 3.sp, color = Palette.Ink, modifier = Modifier.padding(start = 10.dp))
            }
            VSpace(28.dp)
            Text("Pilotez vos projets, clients et finances.", fontSize = 30.sp, lineHeight = 34.sp, fontWeight = FontWeight.Medium, color = Palette.Ink)
            VSpace(8.dp)
            Text("Connectez-vous avec le compte créé sur le site Orbit.", fontSize = 15.sp, color = Palette.Ink.copy(alpha = 0.65f))
            VSpace(24.dp)
            WhiteCard(radius = 28.dp) {
                Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Field("Adresse e-mail", email, { email = it; vm.dismissError() }, keyboard = KeyboardType.Email, next = true)
                    Field(
                        "Mot de passe", password, { password = it; vm.dismissError() },
                        keyboard = KeyboardType.Password, visual = if (show) VisualTransformation.None else PasswordVisualTransformation(),
                        trailing = { Icon(if (show) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility, if (show) "Masquer le mot de passe" else "Afficher le mot de passe", tint = Palette.Muted, modifier = Modifier.size(22.dp).clickable { show = !show }) },
                        onDone = { if (canSubmit) vm.login(email, password) },
                    )
                    vm.error?.let { Text(it, color = Palette.Red, fontSize = 14.sp, modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(Palette.Red.copy(alpha = 0.1f)).padding(12.dp)) }
                    Box(
                        Modifier.fillMaxWidth().height(52.dp).clip(RoundedCornerShape(50)).background(if (canSubmit) Palette.Ink else Palette.Ink.copy(alpha = 0.35f))
                            .clickable(enabled = canSubmit) { vm.login(email, password) },
                        contentAlignment = Alignment.Center,
                    ) { Text(if (vm.busy) "Connexion…" else "Se connecter", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Medium) }
                }
            }
            VSpace(14.dp)
            Text("Pas encore de compte ? Créez-le sur le site, puis revenez ici.", fontSize = 13.sp, color = Palette.Ink.copy(alpha = 0.6f), textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
        }
    }
}

@Composable
private fun Field(
    label: String, value: String, onChange: (String) -> Unit,
    keyboard: KeyboardType = KeyboardType.Text, next: Boolean = false, visual: VisualTransformation = VisualTransformation.None,
    trailing: @Composable (() -> Unit)? = null, onDone: () -> Unit = {},
) {
    Column {
        Text(label, fontSize = 12.sp, color = Palette.Muted, modifier = Modifier.padding(start = 4.dp, bottom = 4.dp))
        Row(
            Modifier.fillMaxWidth().height(52.dp).clip(RoundedCornerShape(16.dp)).background(Color(0xFFF3F3F6)).padding(horizontal = 16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            BasicTextField(
                value = value, onValueChange = onChange, singleLine = true, visualTransformation = visual,
                textStyle = TextStyle(fontSize = 16.sp, color = Palette.Ink),
                cursorBrush = SolidColor(Palette.Ink),
                keyboardOptions = KeyboardOptions(keyboardType = keyboard, imeAction = if (next) ImeAction.Next else ImeAction.Done),
                keyboardActions = KeyboardActions(onDone = { onDone() }),
                modifier = Modifier.weight(1f),
            )
            trailing?.invoke()
        }
    }
}

@Composable
fun OrbitMark(modifier: Modifier, color: Color) {
    Canvas(modifier) {
        val w = size.minDimension * 0.15f
        drawArc(color, startAngle = -60f, sweepAngle = 300f, useCenter = false, topLeft = Offset(w, w), size = androidx.compose.ui.geometry.Size(size.width - 2 * w, size.height - 2 * w), style = Stroke(w, cap = StrokeCap.Round))
        drawCircle(Color(0xFF5C9BFF), radius = size.minDimension * 0.13f, center = Offset(size.width * 0.78f, size.height * 0.24f))
    }
}

// ────────────────────────────── Accueil ──────────────────────────────

@Composable
fun HomeScreen(vm: AppViewModel, snap: Snapshot, onChat: () -> Unit, onProjects: () -> Unit, header: @Composable () -> Unit) {
    val s = vm.session!!
    val today = LocalDate.now()
    val events = remember(snap) { snap.events() }
    val upcoming = remember(events) { events.filter { !it.date.isBefore(today) }.take(3) }

    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 130.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        item { header() }
        item {
            WhiteCard(radius = 34.dp) {
                Column(Modifier.padding(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    TodayWidget(today, upcoming)
                    Row(Modifier.fillMaxWidth().height(228.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        AssistantWidget(Modifier.weight(1f).fillMaxHeight(), onChat)
                        FinanceWidget(Modifier.weight(1f).fillMaxHeight(), snap, s.currency, today)
                    }
                }
            }
        }
        item {
            WhiteCard(radius = 34.dp) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    SectionHeader("Projets actifs", "Tout voir ›", onProjects)
                    val active = snap.activeProjects
                    if (active.isEmpty()) EmptyNote("Aucun projet en cours. Créez-en un depuis le site Orbit.")
                    active.take(3).forEachIndexed { i, p -> ProjectCard(snap, p, i, expandable = false) }
                }
            }
        }
        val open = snap.invoices.filter { snap.remaining(it) > 0.005 }.sortedBy { it.due ?: LocalDate.MAX }
        if (open.isNotEmpty()) item {
            WhiteCard(radius = 34.dp) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    SectionHeader("À encaisser")
                    open.take(4).forEach { inv ->
                        val late = inv.due != null && inv.due.isBefore(today)
                        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Color(0xFFF7F7F9)).padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text(inv.number, fontSize = 15.sp, fontWeight = FontWeight.Medium, color = Palette.Ink)
                                Text(snap.clientName(inv.clientId) + (inv.due?.let { " · " + it.shortLabel() } ?: ""), fontSize = 13.sp, color = if (late) Palette.Red else Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            Text(money(snap.remaining(inv), s.currency), fontSize = 15.sp, fontWeight = FontWeight.Medium, color = if (late) Palette.Red else Palette.Ink)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun TodayWidget(today: LocalDate, upcoming: List<Event>) {
    GradientCard(Palette.Today, Modifier.fillMaxWidth(), radius = 26.dp) {
        Row(Modifier.padding(14.dp).height(170.dp)) {
            Column(Modifier.width(112.dp).fillMaxHeight(), verticalArrangement = Arrangement.SpaceBetween) {
                Text(today.shortLabel().replaceFirstChar { it.uppercase() }, fontSize = 30.sp, fontWeight = FontWeight.Medium, color = Color(0xFF1E4D0B), lineHeight = 32.sp)
                Text(today.weekdayLong(), fontSize = 14.sp, color = Color(0xFF1E4D0B).copy(alpha = 0.55f))
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (upcoming.isEmpty()) {
                    Box(Modifier.fillMaxSize().clip(RoundedCornerShape(16.dp)).background(Color.White.copy(alpha = 0.7f)).padding(14.dp), contentAlignment = Alignment.CenterStart) {
                        Text("Rien de prévu pour le moment.", fontSize = 14.sp, color = Palette.Muted)
                    }
                }
                upcoming.take(2).forEach { e ->
                    val accent = e.kind.accent()
                    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Color.White.copy(alpha = 0.92f)).padding(horizontal = 12.dp, vertical = 9.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.width(3.dp).height(34.dp).clip(RoundedCornerShape(2.dp)).background(accent))
                        Column(Modifier.padding(start = 10.dp)) {
                            Text(e.title, fontSize = 14.sp, fontWeight = FontWeight.Medium, color = Palette.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(if (e.date == today) "Aujourd'hui" else e.date.shortLabel(), fontSize = 13.sp, color = Palette.Muted, maxLines = 1)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AssistantWidget(modifier: Modifier, onChat: () -> Unit) {
    GradientCard(Palette.Assistant, modifier, radius = 26.dp, onClick = onChat) {
        Column(Modifier.fillMaxSize().padding(14.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.SpaceBetween) {
            // Deux bulles de discussion stylisées
            Box(Modifier.height(86.dp).fillMaxWidth()) {
                Box(Modifier.padding(start = 14.dp, top = 22.dp).size(width = 62.dp, height = 46.dp).clip(RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp, bottomEnd = 18.dp, bottomStart = 4.dp)).background(Brush.linearGradient(listOf(Color(0xFFFF7FA8), Color(0xFFFFB3C9)))))
                Box(Modifier.padding(start = 56.dp, top = 4.dp).size(width = 66.dp, height = 48.dp).clip(RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp, bottomStart = 18.dp, bottomEnd = 4.dp)).background(Brush.linearGradient(listOf(Color(0xFF6FB6FF), Color(0xFFB7D9FF)))))
            }
            Text("Parlons maintenant !", fontSize = 15.sp, fontWeight = FontWeight.Medium, color = Palette.Ink, textAlign = TextAlign.Center)
            Box(Modifier.clip(RoundedCornerShape(50)).background(Color(0xFF222224)).padding(horizontal = 22.dp, vertical = 11.dp)) {
                Text("Démarrer", color = Color.White, fontSize = 15.sp)
            }
        }
    }
}

@Composable
private fun FinanceWidget(modifier: Modifier, snap: Snapshot, currency: String, today: LocalDate) {
    val got = snap.collectedIn(today.year, today.monthValue)
    val due = snap.dueIn(today.year, today.monthValue)
    val ratio = if (got + due <= 0.0) 0f else (got / (got + due)).toFloat()
    GradientCard(Palette.Finance, modifier, radius = 26.dp) {
        Column(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.SpaceBetween) {
            Column {
                Text(moneyShort(got, currency), fontSize = 28.sp, fontWeight = FontWeight.Medium, color = Color(0xFF123FBF), lineHeight = 30.sp, maxLines = 1)
                Text("Encaissé ce mois", fontSize = 14.sp, color = Color(0xFF123FBF).copy(alpha = 0.55f))
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End, verticalAlignment = Alignment.Bottom) {
                Column(Modifier.weight(1f)) {
                    Text("Reste ${moneyShort(due, currency)}", fontSize = 12.sp, color = Color(0xFF123FBF).copy(alpha = 0.6f))
                }
                Ring(ratio, Modifier.size(66.dp)) {
                    Box(Modifier.size(34.dp).clip(CircleShape).background(Palette.Blue), contentAlignment = Alignment.Center) {
                        Text("${(ratio * 100).toInt()}%", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Medium)
                    }
                }
            }
        }
    }
}

private fun Kind.accent() = when (this) { Kind.TASK -> Palette.TaskAccent; Kind.INVOICE -> Palette.InvoiceAccent; Kind.DELIVERY -> Palette.DeliveryAccent }
private fun Kind.brush() = when (this) { Kind.TASK -> Palette.TaskCard; Kind.INVOICE -> Palette.InvoiceCard; Kind.DELIVERY -> Palette.DeliveryCard }
private fun Kind.icon(): ImageVector = when (this) { Kind.TASK -> Icons.Rounded.Check; Kind.INVOICE -> Icons.Rounded.ReceiptLong; Kind.DELIVERY -> Icons.Rounded.LocalShipping }

private val TileBrushes = listOf(
    Brush.linearGradient(listOf(Color(0xFFFF9EC4), Color(0xFF7DB0FF))),
    Brush.linearGradient(listOf(Color(0xFFFFE08A), Color(0xFFFF9E6B))),
    Brush.linearGradient(listOf(Color(0xFFA6F28B), Color(0xFF6FD0FF))),
    Brush.linearGradient(listOf(Color(0xFFD7B8FF), Color(0xFF8FB5FF))),
)

@Composable
fun ProjectCard(snap: Snapshot, p: Project, index: Int, expandable: Boolean) {
    var open by rememberSaveable(p.id) { mutableStateOf(false) }
    val tasks = snap.tasksOf(p)
    val left = tasks.count { it.status != "done" }
    val progress = snap.progress(p)
    val invoices = snap.invoices.count { it.projectId == p.id }
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(26.dp)).background(Color(0xFFF7F7F9)).let { if (expandable) it.clickable { open = !open } else it }.padding(14.dp).animateContentSize(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(verticalAlignment = Alignment.Top) {
            Column(Modifier.weight(1f).padding(top = 2.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                AvatarStack(listOf(snap.clientName(p.clientId)).filter { it != "—" })
                Text(p.name, fontSize = 20.sp, lineHeight = 24.sp, fontWeight = FontWeight.Medium, color = Palette.Ink, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text(
                    plural(tasks.size, "tâche") + "  •  " + plural(invoices, "facture") + (p.deadline?.let { "  •  " + it.shortLabel() } ?: ""),
                    fontSize = 13.sp, color = Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis,
                )
            }
            Box(
                Modifier.padding(start = 10.dp).size(88.dp).shadow(4.dp, RoundedCornerShape(20.dp)).clip(RoundedCornerShape(20.dp)).background(TileBrushes[index % TileBrushes.size]),
                contentAlignment = Alignment.Center,
            ) {
                Box(Modifier.size(56.dp).clip(RoundedCornerShape(16.dp)).background(Color.White.copy(alpha = 0.28f)).border(1.dp, Color.White.copy(alpha = 0.6f), RoundedCornerShape(16.dp)), contentAlignment = Alignment.Center) {
                    Icon(Icons.Rounded.FolderOpen, null, tint = Color.White, modifier = Modifier.size(30.dp))
                }
            }
        }
        SegmentedProgress(progress, if (tasks.isEmpty()) "Aucune tâche" else if (left == 0) "Terminé" else "$left restante${if (left > 1) "s" else ""}")
        if (open) {
            if (tasks.isEmpty()) Text("Ajoutez des tâches depuis le site : l'avancement se met à jour automatiquement.", fontSize = 13.sp, color = Palette.Muted)
            tasks.sortedBy { it.status == "done" }.forEach { t ->
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(if (t.status == "done") Icons.Rounded.CheckCircle else Icons.Rounded.RadioButtonUnchecked, null, tint = if (t.status == "done") Palette.Blue else Palette.Muted, modifier = Modifier.size(22.dp))
                    Column(Modifier.padding(start = 10.dp)) {
                        Text(t.title, fontSize = 15.sp, color = if (t.status == "done") Palette.Muted else Palette.Ink, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        t.due?.let { Text("Échéance " + it.shortLabel(), fontSize = 12.sp, color = if (t.status != "done" && it.isBefore(LocalDate.now())) Palette.Red else Palette.Muted) }
                    }
                }
            }
        }
    }
}

// ────────────────────────────── Calendrier ──────────────────────────────

@Composable
fun CalendarScreen(snap: Snapshot, currency: String, header: @Composable (monthLabel: String, onPrev: () -> Unit, onNext: () -> Unit) -> Unit) {
    val today = LocalDate.now()
    var selected by rememberSaveable { mutableStateOf(today.toString()) }
    val sel = LocalDate.parse(selected)
    val month = YearMonth.from(sel)
    val events = remember(snap) { snap.events() }
    val byDay = remember(events) { events.groupBy { it.date } }
    val days = remember(month) { (1..month.lengthOfMonth()).map { month.atDay(it) } }
    val listState = rememberLazyListState()
    LaunchedEffect(selected) { listState.animateScrollToItem((sel.dayOfMonth - 3).coerceAtLeast(0)) }

    Column(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxWidth().shadow(1.dp, RoundedCornerShape(bottomStart = 32.dp, bottomEnd = 32.dp)).clip(RoundedCornerShape(bottomStart = 32.dp, bottomEnd = 32.dp)).background(Color.White).padding(bottom = 16.dp)) {
            header(
                month.label() + if (month.year != today.year) " ${month.year}" else "",
                { selected = month.minusMonths(1).let { if (it == YearMonth.from(today)) today else it.atDay(1) }.toString() },
                { selected = month.plusMonths(1).let { if (it == YearMonth.from(today)) today else it.atDay(1) }.toString() },
            )
            LazyRow(state = listState, contentPadding = PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                itemsIndexed(days) { _, d ->
                    val isSel = d == sel
                    val has = byDay.containsKey(d)
                    Column(
                        Modifier.width(56.dp).height(100.dp).clip(RoundedCornerShape(30.dp))
                            .background(if (isSel) Palette.Ink else Color(0xFFF4F4F6)).clickable { selected = d.toString() },
                        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
                    ) {
                        Text("${d.dayOfMonth}", fontSize = 24.sp, fontWeight = FontWeight.Medium, color = if (isSel) Color.White else Palette.Ink)
                        Text(d.weekdayShort(), fontSize = 13.sp, color = if (isSel) Color.White.copy(alpha = 0.8f) else Palette.Muted)
                        Box(Modifier.padding(top = 6.dp).size(5.dp).clip(CircleShape).background(if (has) (if (isSel) Color.White else Palette.Blue) else Color.Transparent))
                    }
                }
            }
        }
        val dayEvents = byDay[sel].orEmpty()
        val next = remember(sel, events) { events.filter { it.date.isAfter(sel) }.take(4) }
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 18.dp, bottom = 130.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            item {
                Text(sel.weekdayLong() + " " + sel.shortLabel(), fontSize = 15.sp, color = Palette.Muted, modifier = Modifier.padding(start = 4.dp))
            }
            if (dayEvents.isEmpty()) item { EmptyNote("Rien de prévu ce jour-là.") }
            Kind.entries.forEach { kind ->
                val group = dayEvents.filter { it.kind == kind }
                if (group.isNotEmpty()) item(key = kind.name + selected) {
                    Row(Modifier.fillMaxWidth()) {
                        Text(kind.label, fontSize = 13.sp, color = Palette.Muted, modifier = Modifier.width(66.dp).padding(top = 4.dp))
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Box(Modifier.fillMaxWidth().height(1.dp).background(Palette.Line))
                            group.forEach { EventCard(it, currency, today) }
                        }
                    }
                }
            }
            if (next.isNotEmpty()) {
                item { Text("À venir", fontSize = 15.sp, color = Palette.Muted, modifier = Modifier.padding(start = 4.dp, top = 8.dp)) }
                next.forEach { e -> item { Row(Modifier.fillMaxWidth()) { Text(e.date.shortLabel(), fontSize = 13.sp, color = Palette.Muted, modifier = Modifier.width(66.dp).padding(top = 18.dp)); Box(Modifier.weight(1f)) { EventCard(e, currency, today) } } } }
            }
        }
    }
}

@Composable
private fun EventCard(e: Event, currency: String, today: LocalDate) {
    val late = e.date.isBefore(today)
    val top = when (e.kind) {
        Kind.TASK -> "À faire · " + e.subtitle
        Kind.INVOICE -> "À encaisser · " + money(e.amount ?: 0.0, currency)
        Kind.DELIVERY -> "Livraison · " + e.subtitle
    }
    Row(Modifier.fillMaxWidth().shadow(1.dp, RoundedCornerShape(24.dp)).clip(RoundedCornerShape(24.dp)).background(e.kind.brush())) {
        Box(Modifier.width(8.dp).fillMaxHeight().background(e.kind.accent()))
        Column(Modifier.weight(1f).padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(if (late) "En retard · $top" else top, fontSize = 12.sp, color = if (late) Palette.Red else Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(e.title, fontSize = 20.sp, lineHeight = 24.sp, fontWeight = FontWeight.Medium, color = Palette.Ink, maxLines = 3, overflow = TextOverflow.Ellipsis)
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.weight(1f)) { AvatarStack(e.people.distinct().filter { it != "—" }, size = 28.dp) }
                Box(Modifier.width(54.dp).height(32.dp).clip(RoundedCornerShape(50)).background(e.kind.accent()), contentAlignment = Alignment.Center) {
                    Icon(e.kind.icon(), e.kind.label, tint = Color.White, modifier = Modifier.size(18.dp))
                }
            }
        }
    }
}

// ────────────────────────────── Projets ──────────────────────────────

@Composable
fun ProjectsScreen(snap: Snapshot, focusSearch: Boolean, header: @Composable () -> Unit) {
    var query by rememberSaveable { mutableStateOf("") }
    var filter by rememberSaveable { mutableStateOf(0) }
    val filters = listOf("Tous", "En cours", "Terminés")
    val list = remember(snap, query, filter) {
        snap.projects.filter { p ->
            val okFilter = when (filter) { 1 -> snap.isActive(p); 2 -> !snap.isActive(p); else -> true }
            okFilter && (query.isBlank() || p.name.contains(query, ignoreCase = true) || snap.clientName(p.clientId).contains(query, ignoreCase = true))
        }
    }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 130.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { header() }
        item {
            Row(Modifier.fillMaxWidth().height(50.dp).clip(RoundedCornerShape(50)).background(Color.White).padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.Search, null, tint = Palette.Muted, modifier = Modifier.size(20.dp))
                BasicTextField(
                    value = query, onValueChange = { query = it }, singleLine = true,
                    textStyle = TextStyle(fontSize = 16.sp, color = Palette.Ink), cursorBrush = SolidColor(Palette.Ink),
                    modifier = Modifier.weight(1f).padding(start = 10.dp),
                    decorationBox = { inner -> if (query.isEmpty()) Text("Rechercher un projet ou un client", color = Palette.Muted, fontSize = 15.sp); inner() },
                )
            }
        }
        item {
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                filters.forEachIndexed { i, l ->
                    Text(l, fontSize = 14.sp, color = if (filter == i) Color.White else Palette.Muted, modifier = Modifier.clip(RoundedCornerShape(50)).background(if (filter == i) Palette.Ink else Color.White).clickable { filter = i }.padding(horizontal = 18.dp, vertical = 10.dp))
                }
            }
        }
        if (list.isEmpty()) item { EmptyNote(if (snap.projects.isEmpty()) "Aucun projet pour le moment. Créez-en un depuis le site Orbit." else "Aucun projet ne correspond.") }
        itemsIndexed(list, key = { _, p -> p.id }) { i, p ->
            WhiteCard(radius = 30.dp) { Box(Modifier.padding(8.dp)) { ProjectCard(snap, p, i, expandable = true) } }
        }
    }
}

// ────────────────────────────── Assistant ──────────────────────────────

@Composable
fun ChatScreen(vm: AppViewModel, header: @Composable () -> Unit) {
    var text by rememberSaveable { mutableStateOf("") }
    val listState = rememberLazyListState()
    val name = vm.session?.name?.substringBefore(" ").orEmpty()
    LaunchedEffect(vm.chat.size, vm.thinking) { if (vm.chat.isNotEmpty()) listState.animateScrollToItem(vm.chat.size + 1) }

    Column(Modifier.fillMaxSize().imeScrollPadding()) {
        Box(Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) { header() }
        LazyColumn(Modifier.weight(1f), state = listState, contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            item {
                Bubble(false, "Bonjour${if (name.isNotBlank()) " $name" else ""} 👋 Je suis l'assistant d'Orbit. Je connais vos projets, clients, factures et dépenses. Posez-moi une question, ou demandez-moi de créer ou d'enregistrer quelque chose.")
            }
            items(vm.chat.size) { i -> Bubble(vm.chat[i].fromUser, vm.chat[i].text) }
            if (vm.thinking) item { Bubble(false, "…") }
        }
        if (vm.suggestions.isNotEmpty() && !vm.thinking) {
            Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                vm.suggestions.forEach { s ->
                    Text(s, fontSize = 14.sp, color = Palette.Ink, maxLines = 1, modifier = Modifier.clip(RoundedCornerShape(50)).background(Color.White).clickable { vm.ask(s) }.padding(horizontal = 16.dp, vertical = 10.dp))
                }
            }
        }
        Row(Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, top = 6.dp, bottom = 110.dp), verticalAlignment = Alignment.CenterVertically) {
            Row(Modifier.weight(1f).heightIn52().clip(RoundedCornerShape(50)).background(Color.White).padding(horizontal = 18.dp), verticalAlignment = Alignment.CenterVertically) {
                BasicTextField(
                    value = text, onValueChange = { text = it }, maxLines = 3,
                    textStyle = TextStyle(fontSize = 16.sp, color = Palette.Ink), cursorBrush = SolidColor(Palette.Ink),
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
                    keyboardActions = KeyboardActions(onSend = { if (text.isNotBlank()) { vm.ask(text); text = "" } }),
                    modifier = Modifier.fillMaxWidth(),
                    decorationBox = { inner -> if (text.isEmpty()) Text("Posez-moi une question…", color = Palette.Muted, fontSize = 15.sp); inner() },
                )
            }
            Box(
                Modifier.padding(start = 10.dp).size(50.dp).clip(CircleShape).background(if (text.isBlank() || vm.thinking) Palette.Ink.copy(alpha = 0.3f) else Palette.Ink)
                    .clickable(enabled = text.isNotBlank() && !vm.thinking) { vm.ask(text); text = "" },
                contentAlignment = Alignment.Center,
            ) { Icon(Icons.AutoMirrored.Rounded.Send, "Envoyer", tint = Color.White, modifier = Modifier.size(22.dp)) }
        }
    }
}

private fun Modifier.heightIn52(): Modifier = this.height(52.dp)

@Composable
private fun Bubble(fromUser: Boolean, text: String) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = if (fromUser) Arrangement.End else Arrangement.Start) {
        Box(
            Modifier.fillMaxWidth(0.86f).wrapAlign(fromUser)
                .clip(RoundedCornerShape(22.dp, 22.dp, if (fromUser) 6.dp else 22.dp, if (fromUser) 22.dp else 6.dp))
                .background(if (fromUser) Palette.Ink else Color.White).padding(horizontal = 16.dp, vertical = 12.dp),
        ) {
            Text(markdown(text), fontSize = 15.sp, lineHeight = 21.sp, color = if (fromUser) Color.White else Palette.Ink)
        }
    }
}

private fun Modifier.wrapAlign(@Suppress("UNUSED_PARAMETER") fromUser: Boolean): Modifier = this

/** Rend le gras **comme ceci** renvoyé par l'assistant. */
private fun markdown(s: String): AnnotatedString = buildAnnotatedString {
    s.split("**").forEachIndexed { i, part ->
        if (i % 2 == 1) withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(part) } else append(part)
    }
}

// ────────────────────────────── Barre de navigation ──────────────────────────────

@Composable
fun BottomBar(items: List<Pair<ImageVector, String>>, selected: Int, onSelect: (Int) -> Unit, modifier: Modifier = Modifier) {
    Row(
        modifier.shadow(10.dp, RoundedCornerShape(50), ambientColor = Color(0x22000000), spotColor = Color(0x22000000)).clip(RoundedCornerShape(50))
            .background(Color(0xF2F1F1F4)).padding(6.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically,
    ) {
        items.forEachIndexed { i, (icon, label) ->
            val on = i == selected
            Box(
                Modifier.width(68.dp).height(54.dp).clip(RoundedCornerShape(50)).background(if (on) Color.White else Color.Transparent).let { if (on) it.shadow(0.dp) else it }
                    .clickable(onClickLabel = label) { onSelect(i) },
                contentAlignment = Alignment.Center,
            ) { Icon(icon, label, tint = if (on) Palette.Ink else Palette.Muted, modifier = Modifier.size(25.dp)) }
        }
    }
}
