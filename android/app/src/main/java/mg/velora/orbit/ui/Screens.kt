package mg.velora.orbit.ui

import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.IntrinsicSize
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
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.Savings
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.Lightbulb
import androidx.compose.material.icons.rounded.People
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.width
import mg.velora.orbit.data.hhmm
import androidx.compose.material.icons.rounded.NorthEast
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
                Text("ORBIT", fontSize = 22.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 3.sp, color = Palette.Ink, modifier = Modifier.padding(start = 10.dp))
            }
            VSpace(28.dp)
            Text("Pilotez vos projets, clients et finances.", fontSize = 34.sp, lineHeight = 37.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink)
            VSpace(8.dp)
            Text("Connectez-vous avec le compte créé sur le site Orbit.", fontSize = 15.sp, color = Palette.Ink.copy(alpha = 0.65f))
            VSpace(14.dp)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("Clients", "Factures", "Finances").forEach { Text(it, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Palette.Ink, modifier = Modifier.clip(RoundedCornerShape(50)).background(Color.White.copy(alpha = 0.7f)).padding(horizontal = 12.dp, vertical = 6.dp)) }
            }
            VSpace(24.dp)
            WhiteCard(radius = 24.dp) {
                Column(Modifier.padding(22.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                    Text("Connexion", fontSize = 24.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink)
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
                    ) { Text(if (vm.busy) "Connexion…" else "Se connecter", color = Palette.OnInk, fontSize = 16.sp, fontWeight = FontWeight.Bold) }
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
            Modifier.fillMaxWidth().height(52.dp).clip(RoundedCornerShape(16.dp)).background(Palette.Soft).border(1.dp, Palette.Line, RoundedCornerShape(16.dp)).padding(horizontal = 16.dp),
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
fun HomeScreen(vm: AppViewModel, snap: Snapshot, nav: Nav, header: @Composable () -> Unit) {
    val s = vm.session!!
    val today = LocalDate.now()
    val events = remember(snap) { snap.events() }
    val upcoming = remember(events) { events.filter { !it.date.isBefore(today) }.take(3) }
    val got = snap.collectedIn(today.year, today.monthValue)
    val due = snap.dueIn(today.year, today.monthValue)
    val open = snap.invoices.filter { snap.remaining(it) > 0.005 }.sortedBy { it.due ?: LocalDate.MAX }
    val remaining = open.sumOf { snap.remaining(it) }

    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 130.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        item { header() }
        item {
            val spent = snap.spentIn(today.year, today.monthValue)
            val late = open.count { it.due != null && it.due.isBefore(today) }
            val todo = snap.tasks.count { it.status != "done" }
            val badge = "%02d/%02d".format(today.monthValue, today.year % 100)
            val cur = s.currency
            val pager = androidx.compose.foundation.pager.rememberPagerState { 4 }
            Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                androidx.compose.foundation.pager.HorizontalPager(pager, pageSpacing = 12.dp) { page ->
                    when (page) {
                        0 -> HeroSlide("Encaissé ce mois", Icons.Rounded.AccountBalanceWallet, money(got, cur), plural(open.size, "facture") + " ouverte" + (if (open.size > 1) "s" else ""), badge, Color(0xFFFAC863), Color(0xFFF6BC50), Color(0xFFB4592B), Color(0xFF7A4A12)) { nav.go("billing:payments") }
                        1 -> HeroSlide("Reste à encaisser", Icons.Rounded.ReceiptLong, money(remaining, cur), if (late > 0) plural(late, "facture") + " en retard" else "Aucun retard", badge, Color(0xFFFFC9B0), Color(0xFFFFB293), Color(0xFFD6603A), Color(0xFF8A3A1B)) { nav.go("billing:invoices") }
                        2 -> HeroSlide("Dépenses ce mois", Icons.Rounded.Savings, money(spent, cur), "Solde du mois " + money(got - spent, cur), badge, Color(0xFFC9EBB0), Color(0xFFB4E096), Color(0xFF4F9A2C), Color(0xFF2F6A12)) { nav.go("finances:expenses") }
                        else -> HeroSlide("Projets actifs", Icons.Rounded.FolderOpen, "${snap.activeProjects.size}", plural(todo, "tâche") + " à faire", badge, Color(0xFFC4D6FF), Color(0xFFA9C2FF), Color(0xFF3F61C9), Color(0xFF223C8A)) { nav.go("projects") }
                    }
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally)) {
                    repeat(4) { i -> Box(Modifier.width(if (i == pager.currentPage) 34.dp else 22.dp).height(3.dp).clip(RoundedCornerShape(50)).background(if (i == pager.currentPage) Palette.Ink else Palette.Soft2)) }
                }
            }
        }
        item { QuickActions(nav) }
        item { HomeSection("Statut financier", "Voir tout") { nav.go("billing:overview") } }
        item { MonthCard(got, due, s.currency) { nav.go("billing:overview") } }
        item { TodayWidget(today, upcoming, nav) }
        item { AssistantStrip(snap.tasks.count { it.status != "done" }, { nav.go("chat") }, { nav.go("calendar") }) }
        item { HomeSection("Projets actifs", "Voir tout") { nav.go("projects") } }
        val active = snap.activeProjects
        if (active.isEmpty()) item { EmptyNote("Aucun projet en cours. Créez-en un depuis le site Orbit.") }
        itemsIndexed(active.take(3)) { i, p -> ProjectCard(snap, p, i) { nav.go("project:" + p.id) } }
        if (open.isNotEmpty()) {
            item { HomeSection("À encaisser", "Voir tout") { nav.go("billing:invoices") } }
            item {
                GroupCard {
                    open.take(4).forEachIndexed { idx, inv ->
                        val late = inv.due != null && inv.due.isBefore(today)
                        Row(Modifier.fillMaxWidth().clickable { nav.go("billing:invoices") }.padding(horizontal = 14.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(42.dp).clip(RoundedCornerShape(14.dp)).background(if (late) Palette.Peach else Palette.Mint), contentAlignment = Alignment.Center) {
                                Icon(Icons.Rounded.ReceiptLong, null, tint = if (late) Palette.Red else Palette.FinanceInk, modifier = Modifier.size(22.dp))
                            }
                            Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                                Text(inv.number, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink)
                                Text(snap.clientName(inv.clientId) + (inv.due?.let { " · " + it.shortLabel() } ?: ""), fontSize = 12.sp, color = if (late) Palette.Red else Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            Text(money(snap.remaining(inv), s.currency), fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = if (late) Palette.Red else Palette.Ink)
                        }
                        if (idx < minOf(open.size, 4) - 1) GroupDivider(start = 70.dp)
                    }
                }
            }
        }
    }
}

@Composable
private fun HomeSection(title: String, action: String, onAction: () -> Unit) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(title, fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Palette.Ink, modifier = Modifier.weight(1f))
        Text(action, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = Palette.Orange, modifier = Modifier.clip(RoundedCornerShape(50)).clickable(onClick = onAction).padding(horizontal = 6.dp, vertical = 4.dp))
    }
}

/** Carte « Balance » de la maquette : orange-jaune, montant, puces et motif en étoile décoratif. */
@Composable
private fun HeroSlide(title: String, icon: ImageVector, amount: String, sub: String, badge: String, top: Color, bottom: Color, ray: Color, label: Color, onClick: () -> Unit) {
    val brush = Brush.verticalGradient(listOf(dim(top, 0.7f), dim(bottom, 0.7f)))
    GradientCard(brush, Modifier.fillMaxWidth().height(190.dp), radius = 28.dp, onClick = onClick) { Box(Modifier.fillMaxSize()) {
        Canvas(Modifier.fillMaxSize()) {
            val ink = if (Palette.dark) ray.copy(alpha = 0.5f) else ray
            val cx = size.width * 0.8f; val cy = size.height * 1.02f
            val rays = listOf(-165f to 0.42f, -145f to 0.62f, -122f to 0.58f, -98f to 0.85f, -72f to 0.66f, -48f to 0.5f, -26f to 0.4f)
            rays.forEach { (deg, len) ->
                val a = Math.toRadians(deg.toDouble()); val l = size.height * len
                val tip = Offset(cx + (Math.cos(a) * l).toFloat(), cy + (Math.sin(a) * l).toFloat())
                val p = androidx.compose.ui.graphics.Path().apply {
                    val nx = (-Math.sin(a) * 10).toFloat(); val ny = (Math.cos(a) * 10).toFloat()
                    moveTo(cx - nx, cy - ny); lineTo(tip.x, tip.y); lineTo(cx + nx, cy + ny); close()
                }
                drawPath(p, ink.copy(alpha = 0.92f))
            }
            val sx = size.width - 40.dp.toPx(); val sy = 36.dp.toPx()
            for (k in 0 until 8) {
                val a = Math.toRadians(k * 22.5); val r = 20.dp.toPx()
                drawLine(if (Palette.dark) Color(0x80F6F4EE) else Color(0xFF2B1B0A), Offset(sx - (Math.cos(a) * r).toFloat(), sy - (Math.sin(a) * r).toFloat()), Offset(sx + (Math.cos(a) * r).toFloat(), sy + (Math.sin(a) * r).toFloat()), strokeWidth = 3.dp.toPx(), cap = StrokeCap.Round)
            }
        }
        Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.size(24.dp).clip(CircleShape).background(Palette.Ink), contentAlignment = Alignment.Center) { Icon(icon, null, tint = dim(top, 0.7f), modifier = Modifier.size(14.dp)) }
                Text(title, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = if (Palette.dark) top else label)
            }
            Text(amount, fontSize = 30.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 1, letterSpacing = (-0.5).sp)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.size(6.dp).clip(CircleShape).background(Palette.Ink))
                Text(sub, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink)
            }
            Box(Modifier.weight(1f))
            Text(badge, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, modifier = Modifier.clip(RoundedCornerShape(10.dp)).background(if (Palette.dark) Color(0x22FFFFFF) else Color(0x55FFF3A8)).padding(horizontal = 10.dp, vertical = 5.dp))
        }
    } }
}

/** Atténue une couleur vive en mode sombre pour ne pas éblouir. */
private fun dim(c: Color, by: Float = 0.62f) = if (Palette.dark) androidx.compose.ui.graphics.lerp(c, Color(0xFF0C0B09), by) else c

/** Carte du jour : date et prochains événements (équivalent du widget « Jan 15 » de la maquette). */
@Composable
private fun TodayWidget(today: LocalDate, upcoming: List<Event>, nav: Nav) {
    val lime = Brush.verticalGradient(listOf(dim(Color(0xFFE6F5A8), 0.78f), dim(Color(0xFFD4EE8A), 0.8f)))
    val limeInk = if (Palette.dark) Color(0xFFD3EC9C) else Color(0xFF3D7A12)
    val chip = if (Palette.dark) Color(0x33000000) else Color.White.copy(alpha = 0.92f)
    GradientCard(lime, Modifier.fillMaxWidth(), radius = 28.dp, onClick = { nav.go("calendar") }) {
        Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min).padding(14.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Column(Modifier.weight(0.42f).fillMaxHeight(), verticalArrangement = Arrangement.SpaceBetween) {
                Text(today.dayOfMonth.toString() + " " + today.month.getDisplayName(DayStyle.SHORT, FR).trimEnd('.'), fontSize = 30.sp, fontWeight = FontWeight.SemiBold, color = limeInk, lineHeight = 34.sp)
                Text(today.weekdayLong(), fontSize = 13.sp, color = limeInk.copy(alpha = 0.7f))
            }
            Column(Modifier.weight(0.58f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (upcoming.isEmpty()) Text("Rien de prévu.", fontSize = 13.sp, color = limeInk, modifier = Modifier.clip(RoundedCornerShape(14.dp)).background(chip).padding(12.dp).fillMaxWidth())
                upcoming.take(2).forEach { e ->
                    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(chip).clickable { nav.go(e.route) }.padding(horizontal = 12.dp, vertical = 9.dp)) {
                        Text(e.title, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(if (e.date == today) "Aujourd'hui" else e.date.shortLabel(), fontSize = 11.sp, color = Palette.Muted, maxLines = 1)
                    }
                }
            }
        }
    }
}

/** Carte verte « Wallet status » : encaissé du mois, reste à venir, taux d'encaissement. */
@Composable
private fun MonthCard(got: Double, due: Double, currency: String, onClick: () -> Unit) {
    val ratio = if (got + due <= 0.0) 0f else (got / (got + due)).toFloat()
    GradientCard(Palette.Finance, Modifier.fillMaxWidth(), radius = 30.dp, onClick = onClick) {
        Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(money(got + due, currency), fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = Palette.Muted, maxLines = 1, modifier = Modifier.clip(RoundedCornerShape(10.dp)).background((if (Palette.dark) Color(0x33000000) else Color.White.copy(alpha = 0.85f))).padding(horizontal = 10.dp, vertical = 5.dp))
                Box(Modifier.weight(1f))
                Box(Modifier.size(38.dp).clip(CircleShape).background((if (Palette.dark) Color(0x33000000) else Color.White.copy(alpha = 0.6f))), contentAlignment = Alignment.Center) { Icon(Icons.Rounded.NorthEast, null, tint = Palette.FinanceInk, modifier = Modifier.size(20.dp)) }
            }
            Text(money(got, currency), fontSize = 30.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 1, letterSpacing = (-0.5).sp, lineHeight = 36.sp)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Reste ${money(due, currency)}", fontSize = 12.sp, color = Palette.FinanceInk.copy(alpha = 0.8f), maxLines = 1)
                    Text("${(ratio * 100).toInt()}% encaissé", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Palette.FinanceInk)
                }
                Box(Modifier.size(width = 138.dp, height = 56.dp)) {
                    listOf(Color(0xFFE5531D) to "Ar", Color(0xFF2D4BC8) to "%", Color(0xFF63B52B) to "✓").forEachIndexed { i, (c, t) ->
                        Box(Modifier.padding(start = (i * 40).dp).size(56.dp).clip(RoundedCornerShape(18.dp)).background(dim(c, 0.35f)).border(2.dp, if (Palette.dark) Color(0x33FFFFFF) else Color(0x99FFFFFF), RoundedCornerShape(18.dp)), contentAlignment = Alignment.Center) {
                            Text(t, fontSize = 18.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AssistantStrip(todo: Int, onChat: () -> Unit, onTasks: () -> Unit) {
    Row(Modifier.fillMaxWidth().height(IntrinsicSize.Max), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Column(Modifier.weight(1f).fillMaxHeight().clip(RoundedCornerShape(28.dp)).background(Palette.Card).padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(Modifier.size(width = 70.dp, height = 56.dp)) {
                Box(Modifier.size(width = 46.dp, height = 36.dp).clip(RoundedCornerShape(14.dp, 14.dp, 14.dp, 4.dp)).background(Brush.linearGradient(listOf(dim(Color(0xFFFF8FB8), 0.3f), dim(Color(0xFFFF5E9E), 0.3f)))))
                Box(Modifier.align(Alignment.BottomEnd).size(width = 46.dp, height = 36.dp).clip(RoundedCornerShape(14.dp, 14.dp, 4.dp, 14.dp)).background(Brush.linearGradient(listOf(dim(Color(0xFF8FC2FF), 0.3f), dim(Color(0xFF4F8BFF), 0.3f)))))
            }
            Text("Parlons maintenant !", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
            Text("Démarrer", color = Palette.OnInk, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.clip(RoundedCornerShape(50)).background(Palette.Ink).clickable(onClick = onChat).padding(horizontal = 16.dp, vertical = 9.dp))
        }
        Column(Modifier.weight(1f).fillMaxHeight().clip(RoundedCornerShape(28.dp)).background(Brush.linearGradient(listOf(dim(Color(0xFFBFD8FF), 0.72f), dim(Color(0xFF8FB8FF), 0.72f)))).clickable(onClick = onTasks).padding(16.dp), verticalArrangement = Arrangement.SpaceBetween) {
            Text("$todo", fontSize = 34.sp, fontWeight = FontWeight.SemiBold, color = if (Palette.dark) Color(0xFFBFD8FF) else Color(0xFF1B4FD8))
            Text("Tâches à faire", fontSize = 13.sp, color = if (Palette.dark) Color(0xFF9DB8E8) else Color(0xFF3B5FA8))
            Box(Modifier.align(Alignment.End).size(46.dp).clip(CircleShape).background(dim(Color(0xFF1B4FD8), 0.15f)), contentAlignment = Alignment.Center) { Icon(Icons.Rounded.Check, null, tint = Color.White, modifier = Modifier.size(24.dp)) }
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
fun ProjectCard(snap: Snapshot, p: Project, index: Int, onClick: () -> Unit) {
    val tasks = snap.tasksOf(p)
    val left = tasks.count { it.status != "done" }
    val progress = snap.progress(p)
    val invoices = snap.invoices.count { it.projectId == p.id }
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(26.dp)).background(Palette.Card).clickable(onClickLabel = "Ouvrir " + p.name, onClick = onClick).padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(verticalAlignment = Alignment.Top) {
            Column(Modifier.weight(1f).padding(top = 2.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                AvatarStack(listOf(snap.clientName(p.clientId)).filter { it != "—" })
                Text(p.name, fontSize = 20.sp, lineHeight = 24.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text(
                    plural(tasks.size, "tâche") + "  •  " + plural(invoices, "facture") + (p.deadline?.let { "  •  " + it.shortLabel() } ?: ""),
                    fontSize = 13.sp, color = Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis,
                )
            }
            Box(
                Modifier.padding(start = 10.dp).size(88.dp).shadow(4.dp, RoundedCornerShape(16.dp)).clip(RoundedCornerShape(16.dp)).background(TileBrushes[index % TileBrushes.size]),
                contentAlignment = Alignment.Center,
            ) {
                Box(Modifier.size(56.dp).clip(RoundedCornerShape(16.dp)).background(Color.White.copy(alpha = 0.28f)).border(1.dp, Color.White.copy(alpha = 0.6f), RoundedCornerShape(16.dp)), contentAlignment = Alignment.Center) {
                    Icon(Icons.Rounded.FolderOpen, null, tint = Palette.OnInk, modifier = Modifier.size(30.dp))
                }
            }
        }
        SegmentedProgress(progress, if (tasks.isEmpty()) "Aucune tâche" else if (left == 0) "Terminé" else "$left restante${if (left > 1) "s" else ""}")
    }
}

// ────────────────────────────── Calendrier ──────────────────────────────

@Composable
fun CalendarScreen(snap: Snapshot, currency: String, nav: Nav, header: @Composable (monthLabel: String, onPrev: () -> Unit, onNext: () -> Unit) -> Unit) {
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
        Column(Modifier.fillMaxWidth().shadow(1.dp, RoundedCornerShape(bottomStart = 32.dp, bottomEnd = 32.dp)).clip(RoundedCornerShape(bottomStart = 32.dp, bottomEnd = 32.dp)).background(Palette.Card).padding(bottom = 16.dp)) {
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
                        Modifier.width(58.dp).height(100.dp).clip(RoundedCornerShape(50))
                            .background(if (isSel) Palette.Ink else Palette.Soft).clickable { selected = d.toString() },
                        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
                    ) {
                        Text("${d.dayOfMonth}", fontSize = 22.sp, fontWeight = FontWeight.ExtraBold, color = if (isSel) Palette.OnInk else Palette.Ink)
                        Text(d.weekdayShort(), fontSize = 13.sp, color = if (isSel) Palette.OnInk.copy(alpha = 0.8f) else Palette.Muted)
                        Box(Modifier.padding(top = 6.dp).size(5.dp).clip(CircleShape).background(if (has) (if (isSel) Palette.OnInk else Palette.Orange) else Color.Transparent))
                    }
                }
            }
        }
        val dayEvents = byDay[sel].orEmpty()
        val next = remember(sel, events) { events.filter { it.date.isAfter(sel) }.take(4) }
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 18.dp, bottom = 130.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            item {
                Column(Modifier.padding(start = 4.dp, bottom = 2.dp)) {
                    Text(sel.weekdayLong() + " " + sel.shortLabel(), fontSize = 24.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink)
                    Text(if (dayEvents.isEmpty()) "Journée libre" else plural(dayEvents.size, "événement"), fontSize = 14.sp, color = Palette.Muted)
                }
            }
            if (dayEvents.isEmpty()) item { EmptyNote("Rien de prévu ce jour-là.") }
            val timed = dayEvents.filter { it.startMin != null }
            if (timed.isNotEmpty()) {
                item(key = "tl$selected") {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        SectionLabel("PLANNING · " + timed.size)
                        DayTimeline(timed, sel == today) { nav.go(it.route) }
                    }
                }
            }
            Kind.entries.forEach { kind ->
                val group = dayEvents.filter { it.kind == kind && it.startMin == null }
                if (group.isNotEmpty()) {
                    item(key = "h" + kind.name + selected) { SectionLabel(kind.label.uppercase() + " · " + group.size) }
                    items(group.size, key = { kind.name + selected + it }) { i -> EventCard(group[i], currency, today) { nav.go(group[i].route) } }
                }
            }
            if (next.isNotEmpty()) {
                item { SectionLabel("À VENIR") }
                items(next.size, key = { "n" + it }) { i ->
                    val e = next[i]
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(e.date.weekdayLong() + " " + e.date.shortLabel(), fontSize = 13.sp, color = Palette.Muted, modifier = Modifier.padding(start = 6.dp))
                        EventCard(e, currency, today) { nav.go(e.route) }
                    }
                }
            }
        }
    }
}

/** Frise horaire d'une journée : une ligne par heure, les tâches planifiées placées selon leur début/fin. */
@Composable
private fun DayTimeline(events: List<Event>, isToday: Boolean, onClick: (Event) -> Unit) {
    val hourH = 68.dp
    val sorted = events.sortedBy { it.startMin }
    fun endOf(e: Event) = maxOf(e.endMin?.takeIf { it > e.startMin!! } ?: (e.startMin!! + 60), e.startMin!! + 45)
    val firstH = minOf(8, sorted.first().startMin!! / 60)
    val lastH = maxOf(18, (sorted.maxOf { endOf(it) } + 59) / 60)
    // Voies pour les tâches qui se chevauchent.
    val lanes = mutableListOf<Int>()
    val laneOf = sorted.map { e ->
        var l = lanes.indexOfFirst { it <= e.startMin!! }
        if (l < 0) { lanes.add(0); l = lanes.lastIndex }
        lanes[l] = endOf(e); l
    }
    val nLanes = lanes.size
    val now = remember { java.time.LocalTime.now().let { it.hour * 60 + it.minute } }
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(Palette.Card).padding(vertical = 14.dp, horizontal = 12.dp)) {
        Box(Modifier.fillMaxWidth().height(hourH * (lastH - firstH))) {
            for (h in firstH..lastH) {
                val y = hourH * (h - firstH)
                Text("%02d:00".format(h), fontSize = 11.sp, color = Palette.Muted, modifier = Modifier.offset(y = y - 7.dp).width(40.dp))
                Box(Modifier.offset(x = 46.dp, y = y).fillMaxWidth().height(1.dp).background(Palette.Line))
            }
            BoxWithConstraints(Modifier.fillMaxSize().padding(start = 50.dp)) {
                val laneW = (maxWidth - 4.dp * (nLanes - 1)) / nLanes
                sorted.forEachIndexed { i, e ->
                    val s0 = e.startMin!!
                    val top = hourH * ((s0 - firstH * 60) / 60f)
                    val h = (hourH * ((endOf(e) - s0) / 60f)).coerceAtLeast(44.dp) - 3.dp
                    Column(
                        Modifier.offset(x = (laneW + 4.dp) * laneOf[i], y = top + 1.dp).width(laneW).height(h)
                            .clip(RoundedCornerShape(18.dp)).background(when (e.kind) { Kind.TASK -> Palette.Peach; Kind.INVOICE -> Palette.Sun; Kind.DELIVERY -> Palette.Mint }).clickable { onClick(e) }.padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalArrangement = Arrangement.spacedBy(2.dp),
                    ) {
                        Text(e.title, fontSize = 14.sp, lineHeight = 18.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = if (h > 62.dp) 2 else 1, overflow = TextOverflow.Ellipsis)
                        Text(hhmm(s0) + (e.endMin?.let { " – " + hhmm(it) } ?: "") + " · " + e.subtitle, fontSize = 11.sp, color = Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
            if (isToday && now in (firstH * 60)..(lastH * 60)) {
                val y = hourH * ((now - firstH * 60) / 60f)
                Box(Modifier.offset(x = 40.dp, y = y - 4.dp).size(8.dp).clip(CircleShape).background(Palette.Red))
                Box(Modifier.offset(x = 46.dp, y = y - 1.dp).fillMaxWidth().height(2.dp).background(Palette.Red))
            }
        }
    }
}

@Composable
private fun EventCard(e: Event, currency: String, today: LocalDate, onClick: () -> Unit) {
    val late = e.date.isBefore(today)
    val top = when (e.kind) {
        Kind.TASK -> "À faire · " + e.subtitle
        Kind.INVOICE -> "À encaisser · " + money(e.amount ?: 0.0, currency)
        Kind.DELIVERY -> "Livraison · " + e.subtitle
    }
    Row(Modifier.fillMaxWidth().shadow(2.dp, RoundedCornerShape(24.dp), ambientColor = Color(0x14000000), spotColor = Color(0x14000000)).clip(RoundedCornerShape(24.dp)).background(e.kind.brush()).clickable(onClick = onClick)) {
        Column(Modifier.weight(1f).padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(if (late) "En retard · $top" else top, fontSize = 12.sp, color = if (late) Palette.Red else Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(e.title, fontSize = 17.sp, lineHeight = 22.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.weight(1f)) { AvatarStack(e.people.distinct().filter { it != "—" }, size = 28.dp) }
                Box(Modifier.width(58.dp).height(34.dp).clip(RoundedCornerShape(50)).background(e.kind.accent()), contentAlignment = Alignment.Center) {
                    Icon(e.kind.icon(), e.kind.label, tint = Palette.OnInk, modifier = Modifier.size(18.dp))
                }
            }
        }
    }
}

// ────────────────────────────── Projets ──────────────────────────────

@Composable
fun ProjectsScreen(vm: AppViewModel, snap: Snapshot, nav: Nav, onNew: () -> Unit, header: @Composable () -> Unit) {
    var query by rememberSaveable { mutableStateOf("") }
    var filter by rememberSaveable { mutableStateOf(0) }
    val filters = listOf("Tous", "En cours", "Terminés")
    val list = remember(snap, query, filter) {
        snap.projects.filter { p ->
            val okFilter = when (filter) { 1 -> snap.isActive(p); 2 -> !snap.isActive(p); else -> true }
            okFilter && (query.isBlank() || p.name.contains(query, ignoreCase = true) || snap.clientName(p.clientId).contains(query, ignoreCase = true))
        }
    }
    val running = list.filter { snap.isActive(it) }
    val done = list.filter { !snap.isActive(it) }
    val today = LocalDate.now()
    @Composable fun rows(ps: List<Project>) {
        GroupCard {
            ps.forEachIndexed { i, p ->
                val tasks = snap.tasksOf(p)
                val left = tasks.count { it.status != "done" }
                val progress = snap.progress(p)
                val late = snap.isActive(p) && p.deadline?.isBefore(today) == true
                val client = snap.clientName(p.clientId).takeIf { it != "—" }
                val status = if (tasks.isEmpty()) "Aucune tâche" else if (left == 0) "Terminé" else "$left restante${if (left > 1) "s" else ""}"
                Row(Modifier.fillMaxWidth().clickable(onClickLabel = "Ouvrir " + p.name) { nav.go("project:" + p.id) }.padding(horizontal = 14.dp, vertical = 14.dp), verticalAlignment = Alignment.Top) {
                    Box(Modifier.size(46.dp).clip(RoundedCornerShape(14.dp)).background(when (snap.projects.indexOf(p).coerceAtLeast(0) % 3) { 0 -> Palette.Sun; 1 -> Palette.Mint; else -> Palette.Peach }), contentAlignment = Alignment.Center) {
                        Icon(Icons.Rounded.FolderOpen, null, tint = Palette.Ink, modifier = Modifier.size(24.dp))
                    }
                    Column(Modifier.weight(1f).padding(horizontal = 14.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                        Text(p.name, fontSize = 16.sp, lineHeight = 20.sp, fontWeight = FontWeight.Bold, color = Palette.Ink, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        Text(listOfNotNull(client, status).joinToString(" · "), fontSize = 13.sp, color = Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        p.deadline?.let { Text((if (late) "En retard · " else "Échéance ") + it.shortLabel(), fontSize = 12.sp, color = if (late) Palette.Red else Palette.Muted) }
                        Box(Modifier.padding(top = 5.dp).fillMaxWidth().height(5.dp).clip(RoundedCornerShape(50)).background(Palette.Soft2)) {
                            Box(Modifier.fillMaxWidth(progress.coerceIn(0f, 1f)).fillMaxHeight().clip(RoundedCornerShape(50)).background(if (progress >= 0.999f || !snap.isActive(p)) Palette.Green else Palette.Orange))
                        }
                    }
                    Column(horizontalAlignment = Alignment.End, modifier = Modifier.padding(top = 2.dp).width(46.dp)) {
                        Icon(Icons.Rounded.ChevronRight, null, tint = Palette.Muted, modifier = Modifier.size(22.dp))
                        Text("${(progress * 100).toInt()} %", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = Palette.Muted, modifier = Modifier.padding(top = 8.dp))
                    }
                }
                if (i < ps.lastIndex) GroupDivider(start = 74.dp)
            }
        }
    }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 130.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { header() }
        item {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Projets", fontSize = 28.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink)
                    Text("${snap.projects.count { snap.isActive(it) }} en cours · ${snap.projects.count { !snap.isActive(it) }} terminé${if (snap.projects.count { !snap.isActive(it) } > 1) "s" else ""}", fontSize = 13.sp, color = Palette.Muted)
                }
                AddButton("Projet", onNew)
            }
        }
        item { SearchPill(query, { query = it }, "Rechercher un projet ou un client") }
        item {
            val cnt = mapOf("0" to snap.projects.size, "1" to snap.projects.count { snap.isActive(it) }, "2" to snap.projects.count { !snap.isActive(it) })
            FilterDropdown("Afficher", filters.mapIndexed { i, l -> i.toString() to l }, filter.toString(), cnt) { filter = it.toInt() }
        }
        if (list.isEmpty()) item { EmptyNote(if (snap.projects.isEmpty()) "Aucun projet pour le moment. Créez-en un depuis le site Orbit." else "Aucun projet ne correspond.") }
        if (running.isNotEmpty()) { item { SectionLabel("En cours · " + running.size) }; item { rows(running) } }
        if (done.isNotEmpty()) { item { SectionLabel("Terminés · " + done.size) }; item { rows(done) } }
    }
}

// ────────────────────────────── Assistant ──────────────────────────────

@Composable
fun ChatScreen(vm: AppViewModel, nav: Nav, header: @Composable () -> Unit) {
    var text by rememberSaveable { mutableStateOf("") }
    val listState = rememberLazyListState()
    val name = vm.session?.name?.substringBefore(" ").orEmpty()
    LaunchedEffect(vm.chat.size, vm.thinking) { if (vm.chat.isNotEmpty()) listState.animateScrollToItem(vm.chat.size + 1) }

    Column(Modifier.fillMaxSize().imeScrollPadding()) {
        Box(Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) { header() }
        LazyColumn(Modifier.weight(1f), state = listState, contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            item {
                Bubble(false, "Bonjour${if (name.isNotBlank()) " $name" else ""} 👋 Je suis l'assistant et mentor d'Orbit. Je connais vos projets, clients, factures et dépenses, et je peux vous aider à atteindre vos objectifs, mieux gérer budget, temps et décisions. Écrivez-moi en français, en anglais ou en malagasy.", nav)
            }
            if (vm.chat.isEmpty() && vm.suggestions.isNotEmpty()) {
                item { SectionLabel("Vos chiffres") }
                item {
                    GroupCard { vm.suggestions.forEachIndexed { i, sug ->
                        Row(Modifier.fillMaxWidth().clickable { vm.ask(sug) }.padding(horizontal = 14.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(42.dp).clip(RoundedCornerShape(15.dp)).background(when (i % 3) { 0 -> Palette.Sun; 1 -> Palette.Mint; else -> Palette.Peach }), contentAlignment = Alignment.Center) { Icon(Icons.Rounded.AutoAwesome, null, tint = Palette.Ink, modifier = Modifier.size(20.dp)) }
                            Text(sug, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, modifier = Modifier.weight(1f).padding(horizontal = 12.dp))
                            Icon(Icons.Rounded.ChevronRight, null, tint = Palette.Muted, modifier = Modifier.size(22.dp))
                        }
                        if (i < vm.suggestions.lastIndex) GroupDivider(start = 68.dp)
                    } }
                }
                item { SectionLabel("Mentor") }
                item {
                    val mentor = listOf(
                        Icons.Rounded.Savings to "Comment économiser 3 000 000 Ar en 6 mois ?",
                        Icons.Rounded.Schedule to "Comment mieux gérer mon temps ?",
                        Icons.Rounded.AutoAwesome to "Aide-moi à réduire mes dépenses",
                        Icons.Rounded.Lightbulb to "J'hésite sur une décision",
                    )
                    GroupCard { mentor.forEachIndexed { i, (ic, sug) ->
                        Row(Modifier.fillMaxWidth().clickable { vm.ask(sug) }.padding(horizontal = 14.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(42.dp).clip(RoundedCornerShape(15.dp)).background(when (i % 3) { 0 -> Palette.Mint; 1 -> Palette.Sun; else -> Palette.Peach }), contentAlignment = Alignment.Center) { Icon(ic, null, tint = Palette.Ink, modifier = Modifier.size(20.dp)) }
                            Text(sug, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, modifier = Modifier.weight(1f).padding(horizontal = 12.dp))
                            Icon(Icons.Rounded.ChevronRight, null, tint = Palette.Muted, modifier = Modifier.size(22.dp))
                        }
                        if (i < mentor.lastIndex) GroupDivider(start = 68.dp)
                    } }
                }
            }
            items(vm.chat.size) { i -> Bubble(vm.chat[i].fromUser, vm.chat[i].text, nav) }
            if (vm.thinking) item { Bubble(false, "…", nav) }
        }
        if (vm.suggestions.isNotEmpty() && !vm.thinking && vm.chat.isNotEmpty()) {
            Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                vm.suggestions.forEach { s ->
                    Text(s, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Palette.TodayInk, maxLines = 1, modifier = Modifier.clip(RoundedCornerShape(50)).background(Palette.Sun).clickable { vm.ask(s) }.padding(horizontal = 16.dp, vertical = 10.dp))
                }
            }
        }
        val imeOpen = WindowInsets.ime.getBottom(androidx.compose.ui.platform.LocalDensity.current) > 0
        Row(Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, top = 6.dp, bottom = if (imeOpen) 10.dp else 110.dp), verticalAlignment = Alignment.CenterVertically) {
            Row(Modifier.weight(1f).heightIn52().clip(RoundedCornerShape(50)).background(Palette.Card).padding(horizontal = 18.dp), verticalAlignment = Alignment.CenterVertically) {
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
            ) { Icon(Icons.AutoMirrored.Rounded.Send, "Envoyer", tint = Palette.OnInk, modifier = Modifier.size(22.dp)) }
        }
    }
}

private fun Modifier.heightIn52(): Modifier = this.height(52.dp)

@Composable
private fun Bubble(fromUser: Boolean, text: String, nav: Nav) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = if (fromUser) Arrangement.End else Arrangement.Start) {
        Box(
            Modifier.fillMaxWidth(if (fromUser) 0.86f else 0.96f).wrapAlign(fromUser)
                .clip(RoundedCornerShape(26.dp, 26.dp, if (fromUser) 6.dp else 26.dp, if (fromUser) 26.dp else 6.dp))
                .background(if (fromUser) Palette.Ink else Palette.Peach).padding(horizontal = 16.dp, vertical = 12.dp),
        ) {
            if (fromUser) Text(text, fontSize = 15.sp, lineHeight = 21.sp, color = Palette.OnInk) else MarkdownText(text, Palette.Ink) { nav.open(it) }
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
        modifier.shadow(12.dp, RoundedCornerShape(50), ambientColor = Color(0x33000000), spotColor = Color(0x33000000)).clip(RoundedCornerShape(50))
            .background(Palette.Bar).padding(6.dp).animateContentSize(),
        horizontalArrangement = Arrangement.spacedBy(2.dp), verticalAlignment = Alignment.CenterVertically,
    ) {
        items.forEachIndexed { i, (icon, label) ->
            val on = i == selected
            Row(
                Modifier.height(50.dp).clip(RoundedCornerShape(50)).background(if (on) Palette.Ink else Color.Transparent)
                    .clickable(onClickLabel = label) { onSelect(i) }.padding(horizontal = if (on) 16.dp else 14.dp).animateContentSize(),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Icon(icon, label, tint = if (on) Palette.OnInk else Palette.Muted, modifier = Modifier.size(24.dp))
                if (on) Text(label, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = Palette.OnInk, maxLines = 1, softWrap = false)
            }
        }
    }
}


private data class Quick(val route: String, val label: String, val icon: ImageVector)

/** Tuiles blanches défilantes (icône en haut à gauche, libellé en bas), comme « Transfer / Receive / Convert / Bills ». */
@Composable
private fun QuickActions(nav: Nav) {
    val items = listOf(
        Quick("clients", "Clients", Icons.Rounded.People),
        Quick("billing:invoices", "Factures", Icons.Rounded.ReceiptLong),
        Quick("finances:expenses", "Dépenses", Icons.Rounded.AccountBalanceWallet),
        Quick("savings", "Épargne", Icons.Rounded.Savings),
        Quick("documents:contracts", "Contrats", Icons.Rounded.Description),
    )
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        items.forEach { q ->
            Column(
                Modifier.width(96.dp).height(92.dp).clip(RoundedCornerShape(22.dp)).background(Palette.Card).clickable(onClickLabel = q.label) { nav.go(q.route) }.padding(14.dp),
                verticalArrangement = Arrangement.SpaceBetween,
            ) {
                Icon(q.icon, null, tint = Palette.Ink, modifier = Modifier.size(22.dp))
                Text(q.label, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 1)
            }
        }
    }
}
