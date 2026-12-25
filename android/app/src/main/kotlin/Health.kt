package io.github.foxfordkz_cyber.gymd

import android.content.Context
import android.os.Build
import android.os.Build.VERSION_CODES.UPSIDE_DOWN_CAKE
import android.os.ext.SdkExtensions
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.HealthConnectFeatures
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.time.TimeRangeFilter

val READ_STEPS = HealthPermission.getReadPermission(StepsRecord::class)
const val IN_BACKGROUND = HealthPermission.PERMISSION_READ_HEALTH_DATA_IN_BACKGROUND

enum class HealthConnectIs { Here, Missing, Impossible }

interface Health {
    val state: HealthConnectIs

    /** Android counts the steps without any other app as soon as one app may read them. */
    val countsItself: Boolean

    /** This phone lets apps ask for reading in the background. */
    val background: Boolean

    suspend fun granted(): Set<String>

    /** Null when nothing was recorded, which is not the same as zero steps. */
    suspend fun steps(day: Day): Long?
}

class PhoneHealth(private val context: Context) : Health {
    private val client by lazy { HealthConnectClient.getOrCreate(context) }

    override val state
        get() = when (HealthConnectClient.getSdkStatus(context)) {
            HealthConnectClient.SDK_AVAILABLE -> HealthConnectIs.Here
            // From Android 14 on it is a part of the system and cannot be installed.
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED ->
                if (Build.VERSION.SDK_INT < UPSIDE_DOWN_CAKE) HealthConnectIs.Missing else HealthConnectIs.Impossible
            else -> HealthConnectIs.Impossible
        }

    override val countsItself
        get() = Build.VERSION.SDK_INT >= UPSIDE_DOWN_CAKE &&
            SdkExtensions.getExtensionVersion(UPSIDE_DOWN_CAKE) >= 20

    override val background
        get() = client.features.getFeatureStatus(
            HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_IN_BACKGROUND
        ) == HealthConnectFeatures.FEATURE_STATUS_AVAILABLE

    override suspend fun granted() = client.permissionController.getGrantedPermissions()

    // The total of Health Connect counts a walk once when the phone and a watch have both recorded it.
    override suspend fun steps(day: Day): Long? = client.aggregate(
        AggregateRequest(
            metrics = setOf(StepsRecord.COUNT_TOTAL),
            timeRangeFilter = TimeRangeFilter.between(day.from, day.to),
        )
    )[StepsRecord.COUNT_TOTAL]
}
