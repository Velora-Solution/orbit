package mg.velora.orbit.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.clickable
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val INLINE = Regex("""(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))""")
private val LINK = Regex("""^\[([^\]]+)\]\(([^)]+)\)$""")

/** Texte avec **gras**, `code` et [liens](chemin) ; les liens du site sont ouverts dans l'application. */
fun inlineMd(text: String, color: Color, onLink: (String) -> Unit): AnnotatedString = buildAnnotatedString {
    var last = 0
    for (m in INLINE.findAll(text)) {
        append(text.substring(last, m.range.first))
        val p = m.value
        when {
            p.startsWith("**") -> withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(p.drop(2).dropLast(2)) }
            p.startsWith("`") -> withStyle(SpanStyle(fontFamily = FontFamily.Monospace, background = color.copy(alpha = 0.08f))) { append(p.drop(1).dropLast(1)) }
            else -> {
                val l = LINK.find(p)
                if (l == null) append(p) else {
                    val href = l.groupValues[2]
                    withLink(LinkAnnotation.Clickable("l", TextLinkStyles(SpanStyle(color = Palette.Blue, textDecoration = TextDecoration.Underline, fontWeight = FontWeight.Medium))) { onLink(href) }) { append(l.groupValues[1]) }
                }
            }
        }
        last = m.range.last + 1
    }
    append(text.substring(last))
}

private fun cells(line: String) = line.trim().removePrefix("|").removeSuffix("|").split("|").map { it.trim() }
private fun isTableLine(l: String?) = l != null && Regex("""^\s*\|.*\|\s*$""").matches(l)
private fun isSep(l: String?) = l != null && Regex("""^\s*\|[\s:|-]+\|\s*$""").matches(l)

/** Rendu léger du markdown produit par l'assistant : titres, listes, citations, tableaux (affichés en fiches), liens. */
@Composable
fun MarkdownText(text: String, color: Color, onLink: (String) -> Unit) {
    val lines = text.split("\n")
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        var i = 0
        while (i < lines.size) {
            val l = lines[i]
            when {
                l.isBlank() -> i++
                isTableLine(l) && isSep(lines.getOrNull(i + 1)) -> {
                    val head = cells(l)
                    val rows = mutableListOf<List<String>>()
                    i += 2
                    while (i < lines.size && isTableLine(lines[i])) { rows += cells(lines[i]); i++ }
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(vertical = 4.dp)) {
                        rows.forEach { r ->
                            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(color.copy(alpha = 0.06f)).padding(12.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                Text(inlineMd(r.firstOrNull().orEmpty(), color, onLink), fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = color)
                                r.drop(1).forEachIndexed { k, v ->
                                    if (v.isNotBlank() && v != "—") Row {
                                        Text(head.getOrElse(k + 1) { "" }, fontSize = 13.sp, color = color.copy(alpha = 0.55f), modifier = Modifier.width(96.dp))
                                        Text(inlineMd(v, color, onLink), fontSize = 14.sp, color = color, modifier = Modifier.weight(1f))
                                    }
                                }
                            }
                        }
                    }
                }
                l.startsWith("#") -> {
                    val level = l.takeWhile { it == '#' }.length
                    Text(inlineMd(l.trimStart('#').trim(), color, onLink), fontSize = if (level <= 2) 18.sp else 16.sp, fontWeight = FontWeight.Bold, color = color, modifier = Modifier.padding(top = 4.dp))
                    i++
                }
                l.trimStart().startsWith("> ") -> {
                    Row(Modifier.padding(vertical = 2.dp)) {
                        Row(Modifier.width(3.dp).height(20.dp).background(color.copy(alpha = 0.3f))) {}
                        Text(inlineMd(l.trimStart().removePrefix("> "), color, onLink), fontSize = 14.sp, color = color.copy(alpha = 0.8f), modifier = Modifier.padding(start = 10.dp))
                    }
                    i++
                }
                Regex("""^\s*([-*•])\s+""").containsMatchIn(l) -> {
                    Row { Text("•  ", fontSize = 15.sp, color = color); Text(inlineMd(l.replace(Regex("""^\s*([-*•])\s+"""), ""), color, onLink), fontSize = 15.sp, lineHeight = 21.sp, color = color, modifier = Modifier.weight(1f)) }
                    i++
                }
                Regex("""^\s*\d+[.)]\s+""").containsMatchIn(l) -> {
                    val n = Regex("""^\s*(\d+)""").find(l)!!.groupValues[1]
                    Row { Text("$n.  ", fontSize = 15.sp, color = color); Text(inlineMd(l.replace(Regex("""^\s*\d+[.)]\s+"""), ""), color, onLink), fontSize = 15.sp, lineHeight = 21.sp, color = color, modifier = Modifier.weight(1f)) }
                    i++
                }
                else -> { Text(inlineMd(l, color, onLink), fontSize = 15.sp, lineHeight = 21.sp, color = color); i++ }
            }
        }
    }
}
