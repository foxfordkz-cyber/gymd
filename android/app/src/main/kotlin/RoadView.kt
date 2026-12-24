package io.github.foxfordkz_cyber.gymd

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PathMeasure
import android.util.AttributeSet
import android.view.View
import androidx.core.graphics.PathParser
import kotlin.math.ceil
import kotlin.math.max

/** The road of the day from src/Scenes.jsx: the flag stands where the day is walked. */
class RoadView(context: Context, attributes: AttributeSet?) : View(context, attributes) {
    /** 0 is the start, 1 the flag. */
    var part = 0f
        set(value) {
            field = value.coerceIn(0f, 1f)
            invalidate()
        }

    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { strokeCap = Paint.Cap.ROUND }
    private val length = PathMeasure(ROAD, false)
    private val walked = Path()
    private val place = FloatArray(2)

    /** As wide as the card, and never lower than the whole picture. */
    override fun onMeasure(wide: Int, high: Int) {
        val width = MeasureSpec.getSize(wide)
        setMeasuredDimension(width, max(suggestedMinimumHeight, ceil(width * HIGH / WIDE).toInt()))
    }

    override fun onDraw(canvas: Canvas) {
        // The picture stands on the lower edge, above it is only sky.
        val scale = width / WIDE
        canvas.translate(0f, height - HIGH * scale)
        canvas.scale(scale, scale)
        canvas.translate(0f, TOP)

        paint.style = Paint.Style.FILL
        for ((path, colour) in SCENE) canvas.drawPath(path, paint.apply { color = colour })

        // Starts inside the picture and stops in front of the flag.
        val way = length.length * (0.05f + part * 0.91f)
        walked.rewind()
        length.getSegment(0f, way, walked, true)
        line(canvas, ROAD, 13f, 0xffa5622d.toInt())
        line(canvas, ROAD, 9f, 0xffe9b98a.toInt())
        line(canvas, walked, 9f, Color.WHITE)
        line(canvas, POLE, 3f, INK)
        fill(canvas, FLAG, RED)

        length.getPosTan(way, place, null)
        canvas.translate(place[0], place[1])
        fill(canvas, SHADOW, 0xff8f5123.toInt())
        line(canvas, LEGS, 4f, INK)
        fill(canvas, COAT, RED)
        line(canvas, ARMS, 3.5f, RED)
        fill(canvas, HEAD, 0xfff0c39c.toInt())
        fill(canvas, HAIR, INK)
    }

    private fun fill(canvas: Canvas, path: Path, colour: Int) {
        paint.style = Paint.Style.FILL
        paint.color = colour
        canvas.drawPath(path, paint)
    }

    private fun line(canvas: Canvas, path: Path, wide: Float, colour: Int) {
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = wide
        paint.color = colour
        canvas.drawPath(path, paint)
    }

    private companion object {
        const val WIDE = 350f
        const val HIGH = 168f
        const val TOP = 28f
        val INK = 0xff17181b.toInt()
        val RED = 0xffd9303c.toInt()

        fun path(data: String): Path = checkNotNull(PathParser.createPathFromPathData(data))
        fun circle(x: Float, y: Float, r: Float) = Path().apply { addCircle(x, y, r, Path.Direction.CW) }

        val SCENE = listOf(
            circle(214f, 40f, 17f) to 0xfff7b04a.toInt(),
            path("M92 108l46-32 26 8 44-62 48 48 30-28 74 50v48H92z") to 0xff9db4d6.toInt(),
            path("M208 22l48 48 30-28 74 50v48H214c14-40 10-80-6-118z") to 0xff86a1ca.toInt(),
            path("M208 22l19 19-9 7-8-6-9 8-9-9zM286 42l19 13-10 5-9-5-8 4-7-5z") to Color.WHITE,
            path("M-10 100c60-26 110-18 160-2s130-34 210-22v80H-10z") to 0xffdc9a5e.toInt(),
            path("M-10 122c70-18 120-6 180 2s110-18 190-14v40H-10z") to 0xffc67f43.toInt(),
        )
        val ROAD = path("M-6 128C60 134 70 98 132 104C194 110 186 128 246 116C296 106 250 84 312 74")
        val POLE = path("M322 72V36")
        val FLAG = path("M323 36l20 7-20 8z")

        // The person stands on the point 0, 0.
        val SHADOW = Path().apply { addOval(-9f, -2f, 9f, 4f, Path.Direction.CW) }
        val LEGS = path("M-1-10l-4 10M1-10l5 9")
        val COAT = path("M-5-22c0-3 2-5 5-5s5 2 5 5v12H-5z")
        val ARMS = path("M3-22l6 6M-4-21l-4 7")
        val HEAD = circle(0f, -32f, 5f)
        val HAIR = path("M-5-32c0-4 2-6 5-6s5 2 5 5z")
    }
}
