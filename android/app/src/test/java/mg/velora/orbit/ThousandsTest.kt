package mg.velora.orbit

import androidx.compose.ui.text.AnnotatedString
import mg.velora.orbit.ui.ThousandsTransformation
import org.junit.Assert.assertEquals
import org.junit.Test

class ThousandsTest {
    private fun t(s: String) = ThousandsTransformation.filter(AnnotatedString(s))

    @Test fun groups() {
        assertEquals("1 350 000", t("1350000").text.text)
        assertEquals("500", t("500").text.text)
        assertEquals("1 234,5", t("1234,5").text.text)
        assertEquals("", t("").text.text)
    }

    @Test fun offsetsStayInRange() {
        for (s in listOf("", "5", "1234", "1350000", "12345,67")) {
            val r = t(s)
            for (i in 0..s.length) { val o = r.offsetMapping.originalToTransformed(i); assertEquals(i, r.offsetMapping.transformedToOriginal(o)) }
            for (j in 0..r.text.length) { val o = r.offsetMapping.transformedToOriginal(j); assert(o in 0..s.length) }
        }
    }
}
