package io.github.foxfordkz_cyber.gymd

import androidx.annotation.StringRes

enum class Press { OpenGymd, InstallHealth, InstallSource, Allow, Again }

/** What the screen says about a round. `word` is a name or a number inside the text and the button. */
data class Face(
    @param:StringRes val title: Int,
    @param:StringRes val text: Int? = null,
    @param:StringRes val label: Int? = null,
    val press: Press? = null,
    val word: Any? = null,
)

/** An app that writes the steps of the phone into Health Connect. */
data class Source(val name: String, val id: String)

fun sourceFor(maker: String) =
    if (maker.equals("samsung", ignoreCase = true)) Source("Samsung Health", "com.sec.android.app.shealth")
    else Source("Google Health", "com.fitbit.FitbitMobile")

fun faceOf(round: Round, countsItself: Boolean, maker: String): Face = when (round.outcome) {
    Outcome.Sent -> Face(R.string.sent_title)
    Outcome.NoHealth ->
        Face(R.string.health_title, R.string.health_text, R.string.health_press, Press.InstallHealth)
    Outcome.Impossible ->
        Face(R.string.unsupported_title, R.string.unsupported_text, R.string.open_gymd, Press.OpenGymd)
    Outcome.NoKey -> Face(R.string.link_title, R.string.link_text, R.string.open_gymd, Press.OpenGymd)
    Outcome.Refused ->
        Face(R.string.refused_title, R.string.refused_text, R.string.open_gymd, Press.OpenGymd)
    Outcome.NotAllowed -> Face(R.string.allow_title, R.string.allow_text, R.string.allow_press, Press.Allow)
    Outcome.Empty ->
        if (countsItself) Face(R.string.empty_title, R.string.counting_text, R.string.again, Press.Again)
        else Face(
            R.string.empty_title,
            R.string.source_text,
            R.string.source_press,
            Press.InstallSource,
            sourceFor(maker).name,
        )
    Outcome.Unread -> Face(R.string.unread_title, R.string.unread_text, R.string.again, Press.Again)
    Outcome.Offline -> Face(R.string.offline_title, R.string.offline_text, R.string.again, Press.Again)
    Outcome.Busy -> Face(R.string.busy_title, R.string.busy_text, R.string.again, Press.Again)
    Outcome.Down -> Face(R.string.down_title, R.string.down_text, R.string.again, Press.Again)
    Outcome.Rejected ->
        Face(R.string.rejected_title, R.string.rejected_text, R.string.again, Press.Again, round.code)
}
