package mg.velora.orbit.ui

import android.content.Context
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp

/** Palette claire et sombre ; le thème sombre reprend les couleurs du site. */
object Palette {
    /** "system", "light" ou "dark" — enregistré sur l'appareil. */
    var mode by mutableStateOf("system")
    var dark by mutableStateOf(false)

    fun load(ctx: Context) { mode = ctx.getSharedPreferences("orbit_prefs", Context.MODE_PRIVATE).getString("theme", "system") ?: "system" }
    fun setMode(ctx: Context, m: String) { mode = m; ctx.getSharedPreferences("orbit_prefs", Context.MODE_PRIVATE).edit().putString("theme", m).apply() }

    private fun c(light: Long, dk: Long) = Color(if (dark) dk else light)

    val Bg get() = c(0xFFF4F4F6, 0xFF0A0A0B)
    val Card get() = c(0xFFFFFFFF, 0xFF131315)
    val Soft get() = c(0xFFF7F7F9, 0xFF1C1C1F)
    val Soft2 get() = c(0xFFEDEDF1, 0xFF28282C)
    val Ink get() = c(0xFF0A0A0B, 0xFFF4F4F5)
    val OnInk get() = c(0xFFFFFFFF, 0xFF0A0A0B)
    val Muted get() = c(0xFF62626A, 0xFF9A9AA1)
    /** Fin contour des cartes : indispensable en sombre où les ombres ne se voient pas. */
    val Edge get() = if (dark) Color(0x1AFFFFFF) else Color.Transparent
    val Line get() = c(0x14000000, 0x14FFFFFF)
    val Bar get() = c(0xF2F1F1F4, 0xF21C1C1F)
    val Blue get() = c(0xFF1558E0, 0xFF5C9BFF)
    val BlueSoft get() = c(0xFFBFD9FF, 0xFF2A4A80)
    val Green get() = c(0xFF2E7D32, 0xFF3ECF8E)
    val Pink get() = c(0xFFB5239A, 0xFFE35BC7)
    val Red get() = c(0xFFC4262C, 0xFFFF5A5F)
    val Orange get() = c(0xFFB04A00, 0xFFFF8A2A)

    val Today get() = if (dark) Brush.verticalGradient(listOf(Color(0xFF24400F), Color(0xFF1B3010))) else Brush.verticalGradient(listOf(Color(0xFFC6F7A6), Color(0xFFB8F28F)))
    val Assistant get() = if (dark) Brush.verticalGradient(listOf(Color(0xFF3A2236), Color(0xFF2B1D33))) else Brush.verticalGradient(listOf(Color(0xFFFDE4F6), Color(0xFFFBEFFF)))
    val Finance get() = if (dark) Brush.verticalGradient(listOf(Color(0xFF1B3A6B), Color(0xFF16284A))) else Brush.verticalGradient(listOf(Color(0xFFA9CCFF), Color(0xFFDDEBFF)))
    val Hero get() = if (dark) Brush.linearGradient(listOf(Color(0xFF3B1F33), Color(0xFF1B2A4A))) else Brush.linearGradient(listOf(Color(0xFFFFC9DF), Color(0xFFB9D4FF)))
    val TodayInk get() = c(0xFF1E4D0B, 0xFFC6F7A6)
    val FinanceInk get() = c(0xFF123FBF, 0xFFA9CCFF)
    val WidgetInner get() = if (dark) Color(0x52000000) else Color(0xEBFFFFFF)

    val TaskCard get() = if (dark) Brush.horizontalGradient(listOf(Color(0xFF30202D), Color(0xFF181519))) else Brush.horizontalGradient(listOf(Color(0xFFFFF0FA), Color(0xFFFFFFFF)))
    val InvoiceCard get() = if (dark) Brush.horizontalGradient(listOf(Color(0xFF1C2D4A), Color(0xFF15181F))) else Brush.horizontalGradient(listOf(Color(0xFFDDEBFF), Color(0xFFF2F7FF)))
    val DeliveryCard get() = if (dark) Brush.horizontalGradient(listOf(Color(0xFF1F3319), Color(0xFF151A14))) else Brush.horizontalGradient(listOf(Color(0xFFE9FBD9), Color(0xFFFAFFF4)))
    val TaskAccent get() = Pink
    val InvoiceAccent get() = Blue
    val DeliveryAccent get() = c(0xFF4CAF50, 0xFF3ECF8E)
}

private val Type = Typography(
    headlineMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Medium, fontSize = 28.sp, letterSpacing = (-0.5).sp),
    titleLarge = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Medium, fontSize = 22.sp, letterSpacing = (-0.3).sp),
    titleMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Medium, fontSize = 17.sp),
    bodyLarge = TextStyle(fontFamily = FontFamily.SansSerif, fontSize = 16.sp),
    bodyMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontSize = 14.sp),
    bodySmall = TextStyle(fontFamily = FontFamily.SansSerif, fontSize = 12.sp),
    labelSmall = TextStyle(fontFamily = FontFamily.SansSerif, fontSize = 12.sp),
)

@Composable
fun OrbitTheme(content: @Composable () -> Unit) {
    val system = isSystemInDarkTheme()
    val dark = when (Palette.mode) { "dark" -> true; "light" -> false; else -> system }
    Palette.dark = dark
    val scheme = if (dark) darkColorScheme(primary = Palette.Ink, onPrimary = Palette.OnInk, background = Palette.Bg, surface = Palette.Card, onSurface = Palette.Ink, surfaceVariant = Palette.Soft, onSurfaceVariant = Palette.Muted, surfaceContainerHigh = Palette.Card, surfaceContainerHighest = Palette.Soft, surfaceContainer = Palette.Card, surfaceContainerLow = Palette.Card, outline = Palette.Muted)
    else lightColorScheme(primary = Palette.Ink, onPrimary = Palette.OnInk, background = Palette.Bg, surface = Palette.Card, onSurface = Palette.Ink, surfaceVariant = Palette.Soft, onSurfaceVariant = Palette.Muted, surfaceContainerHigh = Palette.Card, surfaceContainerHighest = Palette.Soft, surfaceContainer = Palette.Card, surfaceContainerLow = Palette.Card, outline = Palette.Muted)
    MaterialTheme(colorScheme = scheme, typography = Type) {
        // Interligne unique (≈1,4× la taille) pour un rythme vertical régulier et un texte lisible.
        androidx.compose.runtime.CompositionLocalProvider(
            androidx.compose.material3.LocalTextStyle provides androidx.compose.material3.LocalTextStyle.current.merge(TextStyle(lineHeight = 1.4.em)),
            content = content,
        )
    }
}
