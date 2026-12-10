package mg.velora.orbit.ui

import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.material.icons.rounded.Search
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.animation.core.animateFloat
import androidx.compose.ui.draw.alpha
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.net.URL

private val imageCache = LruCache<String, ImageBitmap>(48)

@Composable
fun rememberRemoteImage(url: String): ImageBitmap? {
    var img by remember(url) { mutableStateOf(imageCache.get(url)) }
    LaunchedEffect(url) {
        if (url.isNotBlank() && img == null) {
            val loaded = withContext(Dispatchers.IO) {
                runCatching { URL(url).openStream().use { BitmapFactory.decodeStream(it) }?.asImageBitmap() }.getOrNull()
            }
            if (loaded != null) { imageCache.put(url, loaded); img = loaded }
        }
    }
    return img
}

private val AvatarColors = listOf(Color(0xFFFFD9B0), Color(0xFFCFE3FF), Color(0xFFE4D5FF), Color(0xFFFFF3A8), Color(0xFFCDEFD0), Color(0xFFFFC9DF))

fun initialsOf(name: String): String =
    name.trim().split(" ", "-").filter { it.isNotBlank() }.take(2).joinToString("") { it.first().uppercase() }.ifBlank { "?" }

@Composable
fun Avatar(name: String, url: String = "", size: Dp = 40.dp, ring: Boolean = false, modifier: Modifier = Modifier) {
    val img = rememberRemoteImage(url)
    val base = modifier.size(size).clip(CircleShape).let { if (ring) it.border(2.dp, Palette.Card, CircleShape) else it }
    if (img != null) {
        Image(img, contentDescription = name, contentScale = ContentScale.Crop, modifier = base)
    } else {
        Box(base.background(AvatarColors[(name.hashCode().and(0x7fffffff)) % AvatarColors.size].let { if (Palette.dark) androidx.compose.ui.graphics.lerp(it, Color(0xFF0C0B09), 0.55f) else it }), contentAlignment = Alignment.Center) {
            Text(initialsOf(name), fontSize = (size.value * 0.36f).sp, fontWeight = FontWeight.SemiBold, color = if (Palette.dark) Palette.Ink else Color(0xFF0A0A0B))
        }
    }
}

/** Pile d'avatars qui se chevauchent, avec « +N » comme sur la maquette. */
@Composable
fun AvatarStack(names: List<String>, max: Int = 3, size: Dp = 30.dp) {
    val shown = names.take(max)
    Row(verticalAlignment = Alignment.CenterVertically) {
        shown.forEachIndexed { i, n -> Avatar(n, size = size, ring = true, modifier = Modifier.offset(x = (-8 * i).dp)) }
        if (names.size > max) {
            Box(
                Modifier.offset(x = (-8 * shown.size).dp).size(size).clip(CircleShape).background(Palette.Soft2).border(2.dp, Palette.Card, CircleShape),
                contentAlignment = Alignment.Center,
            ) { Text("+${names.size - max}", fontSize = 12.sp, color = Palette.Muted) }
        }
    }
}

@Composable
fun CircleButton(icon: ImageVector, description: String, onClick: () -> Unit, badge: Boolean = false, modifier: Modifier = Modifier) {
    Box(
        modifier.size(48.dp).clip(RoundedCornerShape(16.dp)).background(Palette.Card)
            .clickable(role = Role.Button, onClickLabel = description, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(icon, contentDescription = description, tint = Palette.Ink, modifier = Modifier.size(22.dp))
        if (badge) Box(Modifier.align(Alignment.TopEnd).padding(top = 11.dp, end = 12.dp).size(9.dp).clip(CircleShape).background(Palette.Red).border(1.5.dp, Palette.Card, CircleShape))
    }
}

/** Barre de progression en petits segments (comme « 5 lessons left » de la maquette). */
@Composable
fun SegmentedProgress(progress: Float, trailing: String, modifier: Modifier = Modifier, segments: Int = 28) {
    Row(
        modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Palette.Soft2).padding(5.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(
            Modifier.weight(1f).height(26.dp).clip(RoundedCornerShape(12.dp)).background(Palette.Card).padding(horizontal = 4.dp, vertical = 4.dp),
            horizontalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            val filled = (progress * segments).toInt()
            repeat(segments) { i ->
                Box(
                    Modifier.weight(1f).fillMaxHeight().clip(RoundedCornerShape(2.dp))
                        .background(if (i < filled) Palette.Blue.copy(alpha = 0.45f + 0.55f * (i + 1f) / segments) else Palette.Soft2),
                )
            }
        }
        Text(trailing, fontSize = 13.sp, color = Palette.Ink, maxLines = 1, modifier = Modifier.padding(horizontal = 10.dp))
    }
}

@Composable
fun Ring(progress: Float, modifier: Modifier = Modifier, content: @Composable () -> Unit = {}) {
    Box(modifier, contentAlignment = Alignment.Center) {
        Canvas(Modifier.matchParentSizeCompat()) {
            val w = size.minDimension * 0.14f
            val inset = w / 2
            drawCircle(Palette.Card.copy(alpha = 0.7f), radius = size.minDimension / 2 - inset)
            drawArc(
                Palette.FinanceInk, startAngle = -90f, sweepAngle = 360f * progress.coerceIn(0f, 1f), useCenter = false,
                topLeft = Offset(inset, inset), size = Size(size.width - w, size.height - w), style = Stroke(w, cap = StrokeCap.Round),
            )
        }
        content()
    }
}

private fun Modifier.matchParentSizeCompat(): Modifier = this.fillMaxWidth().fillMaxHeight()

@Composable
fun SectionHeader(title: String, action: String? = null, big: Boolean = false, onAction: () -> Unit = {}) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        if (big) Text(title, fontSize = 20.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, modifier = Modifier.weight(1f))
        else Text(title.uppercase(), fontSize = 12.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.2.sp, color = Palette.Muted, modifier = Modifier.weight(1f))
        if (action != null && !big) {
            Text(action, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Palette.Blue, modifier = Modifier.clip(RoundedCornerShape(50)).clickable(onClick = onAction).padding(horizontal = 12.dp, vertical = 8.dp))
        } else if (action != null) {
            Row(
                Modifier.clip(RoundedCornerShape(50)).background(Palette.Soft).clickable(onClick = onAction).padding(horizontal = 14.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(action, fontSize = 14.sp, color = Palette.Muted)
            }
        }
    }
}

@Composable
fun WhiteCard(modifier: Modifier = Modifier, radius: Dp = 24.dp, content: @Composable () -> Unit) {
    Box(modifier.fillMaxWidth().shadow(1.dp, RoundedCornerShape(radius), clip = false).clip(RoundedCornerShape(radius)).background(Palette.Card).border(1.dp, Palette.Edge, RoundedCornerShape(radius))) { content() }
}

@Composable
fun GradientCard(brush: Brush, modifier: Modifier = Modifier, radius: Dp = 24.dp, onClick: (() -> Unit)? = null, content: @Composable () -> Unit) {
    val base = modifier.clip(RoundedCornerShape(radius)).background(brush)
    Box(if (onClick != null) base.clickable(onClick = onClick) else base) { content() }
}

@Composable
fun EmptyNote(text: String) {
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(Palette.Card).padding(16.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Box(Modifier.size(44.dp).clip(RoundedCornerShape(14.dp)).background(Palette.Soft2), contentAlignment = Alignment.Center) {
            Icon(Icons.Rounded.AutoAwesome, null, tint = Palette.Muted, modifier = Modifier.size(22.dp))
        }
        Text(text, color = Palette.Muted, fontSize = 14.sp, lineHeight = 19.sp, maxLines = 4, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
    }
}

@Composable
fun VSpace(h: Dp) = Spacer(Modifier.height(h))

@Composable
fun HSpace(w: Dp) = Spacer(Modifier.width(w))

/** Marges de la barre d'état et de la barre de navigation du système (affichage bord à bord). */
@Composable
fun Modifier.androidSystemPadding(): Modifier = this.then(Modifier.windowInsetsPadding(WindowInsets.systemBars))

/** Remonte le contenu quand le clavier est affiché. */
@Composable
fun Modifier.imeScrollPadding(): Modifier = this.then(Modifier.imePadding())

// ───────── Éléments communs de la refonte « liste groupée » (Plus, Clients, Projets) ─────────

@Composable
fun SectionLabel(text: String) {
    androidx.compose.material3.Text(text.uppercase(), fontSize = 12.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.2.sp, color = Palette.Muted, modifier = Modifier.padding(start = 6.dp, top = 4.dp))
}

/** Carte arrondie qui regroupe des lignes séparées par un filet fin. */
@Composable
fun GroupCard(content: @Composable androidx.compose.foundation.layout.ColumnScope.() -> Unit) {
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(Palette.Card), content = content)
}

@Composable
fun GroupDivider(start: Dp = 72.dp) {
    Box(Modifier.padding(start = start).fillMaxWidth().height(1.dp).background(Palette.Line))
}

/** Champ de recherche en pastille, avec loupe. */
@Composable
fun SearchPill(value: String, onChange: (String) -> Unit, hint: String) {
    Row(Modifier.fillMaxWidth().height(50.dp).clip(RoundedCornerShape(50)).background(Palette.Card).padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
        androidx.compose.material3.Icon(androidx.compose.material.icons.Icons.Rounded.Search, null, tint = Palette.Muted, modifier = Modifier.size(20.dp))
        androidx.compose.foundation.text.BasicTextField(
            value = value, onValueChange = onChange, singleLine = true,
            textStyle = androidx.compose.ui.text.TextStyle(fontSize = 16.sp, color = Palette.Ink), cursorBrush = androidx.compose.ui.graphics.SolidColor(Palette.Ink),
            modifier = Modifier.weight(1f).padding(start = 10.dp),
            decorationBox = { inner -> if (value.isEmpty()) androidx.compose.material3.Text(hint, color = Palette.Muted, fontSize = 15.sp); inner() },
        )
    }
}

data class Metric(val label: String, val value: String, val color: Color? = null)

/** Carte de synthèse : un chiffre principal en grand, puis jusqu'à 3 indicateurs côte à côte. */
@Composable
fun SummaryCard(label: String, value: String, valueColor: Color = Palette.Ink, metrics: List<Metric> = emptyList()) {
    WhiteCard(radius = 28.dp) {
        Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Column {
                androidx.compose.material3.Text(label, fontSize = 13.sp, color = Palette.Muted)
                var size by androidx.compose.runtime.remember(value) { androidx.compose.runtime.mutableStateOf(34f) }
                androidx.compose.material3.Text(value, fontSize = size.sp, fontWeight = FontWeight.SemiBold, color = valueColor, maxLines = 1, softWrap = false,
                    onTextLayout = { if (it.hasVisualOverflow && size > 18f) size -= 2f })
            }
            if (metrics.isNotEmpty()) {
                Box(Modifier.fillMaxWidth().height(1.dp).background(Palette.Line))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    metrics.forEach { m ->
                        Column(Modifier.weight(1f)) {
                            androidx.compose.material3.Text(m.label, fontSize = 12.sp, color = Palette.Muted, maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis)
                            var s by androidx.compose.runtime.remember(m.value) { androidx.compose.runtime.mutableStateOf(15f) }
                            androidx.compose.material3.Text(m.value, fontSize = s.sp, fontWeight = FontWeight.SemiBold, color = m.color ?: Palette.Ink, maxLines = 1, softWrap = false,
                                onTextLayout = { if (it.hasVisualOverflow && s > 10f) s -= 1f })
                        }
                    }
                }
            }
        }
    }
}


/** Écran d'attente : squelettes pulsés + message, ou erreur avec « Réessayer ». */
@Composable
fun LoadingState(loading: Boolean, error: String?, onRetry: () -> Unit) {
    val t = androidx.compose.animation.core.rememberInfiniteTransition(label = "sk")
    val a by t.animateFloat(0.5f, 1f, androidx.compose.animation.core.infiniteRepeatable(androidx.compose.animation.core.tween(900), androidx.compose.animation.core.RepeatMode.Reverse), label = "a")
    Column(Modifier.fillMaxWidth().padding(top = 8.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        if (!loading) {
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(Palette.Card).padding(22.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                androidx.compose.material3.Text("Impossible de charger", fontSize = 18.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink)
                androidx.compose.material3.Text(error ?: "Aucune donnée.", fontSize = 14.sp, color = Palette.Muted, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
                PrimaryButton("Réessayer") { onRetry() }
            }
        } else {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.padding(start = 6.dp)) {
                androidx.compose.material3.CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp, color = Palette.Ink)
                androidx.compose.material3.Text("Chargement de vos données…", fontSize = 14.sp, color = Palette.Muted)
            }
            Box(Modifier.fillMaxWidth().height(190.dp).alpha(a).clip(RoundedCornerShape(32.dp)).background(Palette.Soft2))
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Box(Modifier.weight(1f).height(150.dp).alpha(a).clip(RoundedCornerShape(28.dp)).background(Palette.Soft2))
                Box(Modifier.weight(1f).height(150.dp).alpha(a).clip(RoundedCornerShape(28.dp)).background(Palette.Soft2))
            }
            repeat(2) { Box(Modifier.fillMaxWidth().height(84.dp).alpha(a).clip(RoundedCornerShape(24.dp)).background(Palette.Soft2)) }
        }
    }
}


// ───────── Éléments de la refonte « maquette » (cartes pastel, statistiques, taux de dépense) ─────────

/** Grande carte jaune (comme « Balance » de la maquette) : libellé, montant, indicateurs. */
@Composable
fun HeroCard(label: String, value: String, metrics: List<Metric> = emptyList(), onClick: (() -> Unit)? = null) {
    GradientCard(Palette.Today, Modifier.fillMaxWidth(), radius = 32.dp, onClick = onClick) {
        Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            androidx.compose.material3.Text(label, fontSize = 14.sp, color = Palette.TodayInk.copy(alpha = 0.75f))
            var size by androidx.compose.runtime.remember(value) { androidx.compose.runtime.mutableStateOf(38f) }
            androidx.compose.material3.Text(value, fontSize = size.sp, fontWeight = FontWeight.ExtraBold, color = Palette.TodayInk, maxLines = 1, softWrap = false,
                onTextLayout = { if (it.hasVisualOverflow && size > 20f) size -= 2f })
            if (metrics.isNotEmpty()) Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Palette.WidgetInner).padding(horizontal = 14.dp, vertical = 12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                metrics.forEach { m ->
                    Column(Modifier.weight(1f)) {
                        androidx.compose.material3.Text(m.label, fontSize = 12.sp, color = Palette.Muted, maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis)
                        var sz by androidx.compose.runtime.remember(m.value) { androidx.compose.runtime.mutableStateOf(15f) }
                        androidx.compose.material3.Text(m.value, fontSize = sz.sp, fontWeight = FontWeight.SemiBold, color = m.color ?: Palette.Ink, maxLines = 1, softWrap = false,
                            onTextLayout = { if (it.hasVisualOverflow && sz > 10f) sz -= 1f })
                    }
                }
            }
        }
    }
}

class Stat2(val label: String, val value: String, val ratio: Float, val color: Color, val bg: Color, val icon: ImageVector)

/** Deux cartes « Income / Outcome » : icône pastel, montant et barre 0 % – 100 %. */
@Composable
fun StatPair(a: Stat2, b: Stat2) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        listOf(a, b).forEach { st ->
            Column(Modifier.weight(1f).clip(RoundedCornerShape(26.dp)).background(Palette.Card).padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.size(38.dp).clip(CircleShape).background(Palette.Soft), contentAlignment = Alignment.Center) { androidx.compose.material3.Icon(st.icon, null, tint = Palette.Ink, modifier = Modifier.size(20.dp)) }
                androidx.compose.material3.Text(st.label, fontSize = 13.sp, color = Palette.Muted, maxLines = 1)
                var sz by androidx.compose.runtime.remember(st.value) { androidx.compose.runtime.mutableStateOf(24f) }
                androidx.compose.material3.Text(st.value, fontSize = sz.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 1, softWrap = false,
                    onTextLayout = { if (it.hasVisualOverflow && sz > 12f) sz -= 1f })
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    androidx.compose.material3.Text("0%", fontSize = 10.sp, color = Palette.Muted)
                    androidx.compose.material3.Text("${(st.ratio * 100).toInt()}%", fontSize = 10.sp, fontWeight = FontWeight.SemiBold, color = st.color)
                    androidx.compose.material3.Text("100%", fontSize = 10.sp, color = Palette.Muted)
                }
                Box(Modifier.fillMaxWidth().height(18.dp).clip(RoundedCornerShape(50)).background(Palette.Soft2)) {
                    Box(Modifier.fillMaxWidth(st.ratio.coerceIn(0.05f, 1f)).fillMaxHeight().clip(RoundedCornerShape(50)).background(st.color))
                    Box(Modifier.fillMaxWidth(st.ratio.coerceIn(0.05f, 1f)).fillMaxHeight(), contentAlignment = Alignment.CenterEnd) { Box(Modifier.padding(end = 2.dp).width(3.dp).height(14.dp).clip(RoundedCornerShape(2.dp)).background(Palette.Ink.copy(alpha = 0.85f))) }
                }
            }
        }
    }
}

val SpendColors get() = listOf(Palette.Blue, Palette.Orange, Palette.Green, Palette.Pink)

/** « Current spend rate » : jusqu'à 4 catégories avec pastille, pourcentage et barre segmentée. */
@Composable
fun SpendRateCard(title: String, parts: List<Pair<String, Double>>) {
    val total = parts.sumOf { it.second }
    if (total <= 0.0) return
    val top = parts.sortedByDescending { it.second }.take(4)
    val colors = SpendColors
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(26.dp)).background(Palette.Card).padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        androidx.compose.material3.Text(title, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink)
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
            top.forEachIndexed { i, (name, v) ->
                Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Box(Modifier.size(42.dp).clip(CircleShape).background(colors[i].copy(alpha = 0.16f)), contentAlignment = Alignment.Center) {
                        androidx.compose.material3.Text(name.take(1).uppercase(), fontSize = 16.sp, fontWeight = FontWeight.Bold, color = colors[i])
                    }
                    androidx.compose.material3.Text(name, fontSize = 11.sp, color = Palette.Muted, maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis)
                    androidx.compose.material3.Text("${Math.round(v / total * 100)}%", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = colors[i])
                }
            }
        }
        Row(Modifier.fillMaxWidth().height(10.dp).clip(RoundedCornerShape(50)), horizontalArrangement = Arrangement.spacedBy(2.dp)) {
            top.forEachIndexed { i, (_, v) -> Box(Modifier.weight((v / total).toFloat().coerceAtLeast(0.02f)).fillMaxHeight().background(colors[i].copy(alpha = 0.55f))) }
        }
    }
}

/** Petit bouton rond blanc avec icône (actions rapides d'une ligne). */
@Composable
fun RoundAction(icon: ImageVector, label: String, onClick: () -> Unit) {
    Box(Modifier.size(42.dp).clip(CircleShape).background(Palette.Soft).clickable(onClickLabel = label, onClick = onClick), contentAlignment = Alignment.Center) {
        androidx.compose.material3.Icon(icon, label, tint = Palette.Ink, modifier = Modifier.size(20.dp))
    }
}

/** Anneau « Spending » du tableau de bord de la maquette : total au centre, légende à droite. */
@Composable
fun DonutCard(title: String, total: String, parts: List<Pair<String, Double>>) {
    val sum = parts.sumOf { it.second }
    val cols = listOf(Palette.Orange, Palette.Blue, Palette.Green, Palette.Pink, Color(0xFFF2B84B), Color(0xFF8E7CC3))
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(Palette.Card).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        androidx.compose.material3.Text(title, fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Palette.Ink)
        if (sum <= 0.0) { androidx.compose.material3.Text("Aucune dépense à répartir.", fontSize = 13.sp, color = Palette.Muted); return@Column }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            Box(Modifier.size(132.dp), contentAlignment = Alignment.Center) {
                Canvas(Modifier.fillMaxSize()) {
                    val sw = 18.dp.toPx(); var start = -90f
                    val gap = if (parts.size > 1) 3f else 0f
                    parts.take(6).forEachIndexed { i, (_, v) ->
                        val sweep = (v / sum * 360).toFloat()
                        drawArc(cols[i % cols.size], start + gap / 2, (sweep - gap).coerceAtLeast(1f), false, topLeft = Offset(sw / 2, sw / 2), size = androidx.compose.ui.geometry.Size(size.width - sw, size.height - sw), style = Stroke(sw, cap = StrokeCap.Round))
                        start += sweep
                    }
                }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    androidx.compose.material3.Text(total, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Palette.Ink, maxLines = 1)
                    androidx.compose.material3.Text("Total", fontSize = 11.sp, color = Palette.Muted)
                }
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                parts.take(6).forEachIndexed { i, (k, v) ->
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Box(Modifier.size(8.dp).clip(CircleShape).background(cols[i % cols.size]))
                        androidx.compose.material3.Text(k, fontSize = 12.sp, color = Palette.Ink, maxLines = 1, modifier = Modifier.weight(1f), overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis)
                        androidx.compose.material3.Text("${(v / sum * 100).toInt()}%", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = Palette.Muted)
                    }
                }
            }
        }
    }
}
