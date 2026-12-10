@file:OptIn(androidx.compose.ui.text.ExperimentalTextApi::class)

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

    val Bg get() = c(0xFFF6F3EA, 0xFF0C0B09)
    val Card get() = c(0xFFFFFFFF, 0xFF161512)
    val Soft get() = c(0xFFF7F4EB, 0xFF1F1E1A)
    val Soft2 get() = c(0xFFEEEADD, 0xFF2B2924)
    val Ink get() = c(0xFF1B1A16, 0xFFE4E1D8)
    val OnInk get() = c(0xFFFFFFFF, 0xFF14130F)
    val Muted get() = c(0xFF6E6A5E, 0xFFA09C90)
    /** Fin contour des cartes : indispensable en sombre où les ombres ne se voient pas. */
    val Edge get() = if (dark) Color(0x1AFFFFFF) else Color.Transparent
    val Line get() = c(0x14000000, 0x14FFFFFF)
    val Bar get() = c(0xF7FFFFFF, 0xF21F1E1A)
    val Blue get() = c(0xFF1558E0, 0xFF5C9BFF)
    val BlueSoft get() = c(0xFFBFD9FF, 0xFF2A4A80)
    val Green get() = c(0xFF2E7D32, 0xFF3ECF8E)
    val Pink get() = c(0xFFB5239A, 0xFFE35BC7)
    val Red get() = c(0xFFC4262C, 0xFFFF5A5F)
    val Orange get() = c(0xFFB04A00, 0xFFFF8A2A)

    val Today get() = if (dark) Brush.verticalGradient(listOf(Color(0xFF5A4410), Color(0xFF3F2F0A))) else Brush.verticalGradient(listOf(Color(0xFFF9D56E), Color(0xFFF3BD47)))
    val Assistant get() = if (dark) Brush.verticalGradient(listOf(Color(0xFF4A2D25), Color(0xFF35211C))) else Brush.verticalGradient(listOf(Color(0xFFF8D6CB), Color(0xFFFBE7DF)))
    val Finance get() = if (dark) Brush.verticalGradient(listOf(Color(0xFF34471A), Color(0xFF263514))) else Brush.verticalGradient(listOf(Color(0xFFDDF0B2), Color(0xFFEBF6CF)))
    val Hero get() = if (dark) Brush.linearGradient(listOf(Color(0xFF4A3A12), Color(0xFF3A2620))) else Brush.linearGradient(listOf(Color(0xFFFBE29A), Color(0xFFF8CFC3)))
    val TodayInk get() = c(0xFF3D2B05, 0xFFFBE29A)
    val FinanceInk get() = c(0xFF2B5512, 0xFFD3EC9C)
    val WidgetInner get() = if (dark) Color(0x52000000) else Color(0xCCFFFFFF)
    val Peach get() = c(0xFFF4CFC2, 0xFF4A2D25)
    val Mint get() = c(0xFFDDF0B2, 0xFF34471A)
    val Sun get() = c(0xFFF9D56E, 0xFF5A4410)

    val TaskCard get() = if (dark) Brush.horizontalGradient(listOf(Color(0xFF30202D), Color(0xFF181519))) else Brush.horizontalGradient(listOf(Color(0xFFFBE3DA), Color(0xFFFFFFFF)))
    val InvoiceCard get() = if (dark) Brush.horizontalGradient(listOf(Color(0xFF1C2D4A), Color(0xFF15181F))) else Brush.horizontalGradient(listOf(Color(0xFFFBEAB6), Color(0xFFFFFAEB)))
    val DeliveryCard get() = if (dark) Brush.horizontalGradient(listOf(Color(0xFF1F3319), Color(0xFF151A14))) else Brush.horizontalGradient(listOf(Color(0xFFE3F2BE), Color(0xFFF8FCEA)))
    val TaskAccent get() = Pink
    val InvoiceAccent get() = Blue
    val DeliveryAccent get() = c(0xFF4CAF50, 0xFF3ECF8E)
}

/** Plus Jakarta Sans (variable) : police géométrique de la maquette, embarquée dans l'application. */
val OrbitFont = androidx.compose.ui.text.font.FontFamily(
    listOf(400 to FontWeight.Normal, 500 to FontWeight.Medium, 600 to FontWeight.SemiBold, 700 to FontWeight.Bold, 800 to FontWeight.ExtraBold).map { (w, fw) ->
        androidx.compose.ui.text.font.Font(mg.velora.orbit.R.font.plus_jakarta_sans, fw, variationSettings = androidx.compose.ui.text.font.FontVariation.Settings(androidx.compose.ui.text.font.FontVariation.weight(w)))
    }
)

private val Type = Typography(
    headlineMedium = TextStyle(fontFamily = OrbitFont, fontWeight = FontWeight.Medium, fontSize = 28.sp, letterSpacing = (-0.5).sp),
    titleLarge = TextStyle(fontFamily = OrbitFont, fontWeight = FontWeight.Medium, fontSize = 22.sp, letterSpacing = (-0.3).sp),
    titleMedium = TextStyle(fontFamily = OrbitFont, fontWeight = FontWeight.Medium, fontSize = 17.sp),
    bodyLarge = TextStyle(fontFamily = OrbitFont, fontSize = 16.sp),
    bodyMedium = TextStyle(fontFamily = OrbitFont, fontSize = 14.sp),
    bodySmall = TextStyle(fontFamily = OrbitFont, fontSize = 12.sp),
    labelSmall = TextStyle(fontFamily = OrbitFont, fontSize = 12.sp),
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
            androidx.compose.material3.LocalTextStyle provides androidx.compose.material3.LocalTextStyle.current.merge(TextStyle(fontFamily = OrbitFont, lineHeight = 1.4.em)),
            androidx.compose.ui.platform.LocalDensity provides androidx.compose.ui.unit.Density(androidx.compose.ui.platform.LocalDensity.current.density, androidx.compose.ui.platform.LocalDensity.current.fontScale * 0.93f),
            content = content,
        )
    }
}
