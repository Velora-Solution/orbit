package mg.velora.orbit.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

object Palette {
    val Bg = Color(0xFFF4F4F6)
    val Card = Color(0xFFFFFFFF)
    val Ink = Color(0xFF0A0A0B)
    val Muted = Color(0xFF8A8A92)
    val Line = Color(0x14000000)
    val Blue = Color(0xFF1F6BFF)
    val BlueSoft = Color(0xFFBFD9FF)
    val Green = Color(0xFF2E7D32)
    val Pink = Color(0xFFD63DB8)
    val Red = Color(0xFFE5484D)

    val Today = Brush.verticalGradient(listOf(Color(0xFFC6F7A6), Color(0xFFB8F28F)))
    val Assistant = Brush.verticalGradient(listOf(Color(0xFFFDE4F6), Color(0xFFFBEFFF)))
    val Finance = Brush.verticalGradient(listOf(Color(0xFFA9CCFF), Color(0xFFDDEBFF)))
    val Hero = Brush.linearGradient(listOf(Color(0xFFFFC9DF), Color(0xFFB9D4FF)))

    // Cartes du calendrier : fond dégradé + couleur d'accent
    val TaskCard = Brush.horizontalGradient(listOf(Color(0xFFFFF0FA), Color(0xFFFFFFFF)))
    val InvoiceCard = Brush.horizontalGradient(listOf(Color(0xFFDDEBFF), Color(0xFFF2F7FF)))
    val DeliveryCard = Brush.horizontalGradient(listOf(Color(0xFFE9FBD9), Color(0xFFFAFFF4)))
    val TaskAccent = Color(0xFFD63DB8)
    val InvoiceAccent = Color(0xFF1F6BFF)
    val DeliveryAccent = Color(0xFF4CAF50)
}

private val Scheme = lightColorScheme(
    primary = Palette.Ink,
    onPrimary = Color.White,
    background = Palette.Bg,
    surface = Palette.Card,
    onSurface = Palette.Ink,
)

private val Type = Typography(
    headlineMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Medium, fontSize = 28.sp, letterSpacing = (-0.5).sp),
    titleLarge = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Medium, fontSize = 22.sp, letterSpacing = (-0.3).sp),
    titleMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Medium, fontSize = 17.sp),
    bodyLarge = TextStyle(fontFamily = FontFamily.SansSerif, fontSize = 16.sp),
    bodyMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontSize = 14.sp),
    bodySmall = TextStyle(fontFamily = FontFamily.SansSerif, fontSize = 12.sp),
    labelSmall = TextStyle(fontFamily = FontFamily.SansSerif, fontSize = 11.sp),
)

@Composable
fun OrbitTheme(content: @Composable () -> Unit) {
    // L'interface suit la maquette : thème clair, quel que soit le réglage du système.
    @Suppress("UNUSED_VARIABLE") val dark = isSystemInDarkTheme()
    MaterialTheme(colorScheme = Scheme, typography = Type, content = content)
}
