package studio.engine

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull

@Serializable
data class PackSessionState(
    val values: Map<String, String> = emptyMap(),
    val inputs: Map<String, String> = emptyMap(),
    @SerialName("blocks_output") val blocksOutput: String = "",
    @SerialName("done_blocks") val doneBlocks: List<Int> = emptyList(),
)

@Serializable
data class UnifiedSession(
    val version: Int = 2,
    @SerialName("active_pack") val activePack: String = "brand_campaign",
    @SerialName("easy_mode") val easyMode: Boolean = true,
    @SerialName("pack_states") val packStates: Map<String, PackSessionState> = emptyMap(),
) {
    fun toJson(): String = json.encodeToString(serializer(), this)

    companion object {
        private val json = Json { ignoreUnknownKeys = true; prettyPrint = true; isLenient = true }

        fun createDefault(engine: SuiteEngine): UnifiedSession {
            val states = engine.catalog.packs.associate { pack ->
                pack.id to PackSessionState(values = engine.manifest(pack.id).defaultValues())
            }
            return UnifiedSession(
                activePack = engine.catalog.defaultPack,
                easyMode = true,
                packStates = states,
            )
        }

        fun fromJson(text: String, engine: SuiteEngine): UnifiedSession {
            val root = json.parseToJsonElement(text) as? JsonObject
                ?: throw IllegalArgumentException("작업 파일 형식이 올바르지 않습니다.")
            val base = createDefault(engine)
            val rawPackStates = root["pack_states"] as? JsonObject
                ?: throw IllegalArgumentException("작업 파일에 'pack_states' 항목이 없습니다.")

            val active = (root["active_pack"] as? JsonPrimitive)?.contentOrNull
                ?.takeIf { it in base.packStates } ?: base.activePack
            val easy = (root["easy_mode"] as? JsonPrimitive)?.booleanOrNull ?: true

            val mergedStates = base.packStates.mapValues { (packId, defState) ->
                val raw = rawPackStates[packId] as? JsonObject ?: return@mapValues defState
                val mf = engine.manifest(packId)
                val rawVals = raw["values"] as? JsonObject
                val cleanValues = defState.values.mapValues { (varId, defVal) ->
                    val v = (rawVals?.get(varId) as? JsonPrimitive)?.contentOrNull ?: return@mapValues defVal
                    val spec = mf.variables.first { it.id == varId }
                    if (spec.type == "select" && spec.options.none { it.value == v }) defVal else v
                }
                val cleanInputs = (raw["inputs"] as? JsonObject)?.mapValues {
                    (it.value as? JsonPrimitive)?.contentOrNull ?: ""
                } ?: emptyMap()
                val blocksOut = (raw["blocks_output"] as? JsonPrimitive)?.contentOrNull ?: ""
                val done = (raw["done_blocks"] as? JsonArray)?.mapNotNull {
                    (it as? JsonPrimitive)?.intOrNull
                } ?: emptyList()

                PackSessionState(
                    values = cleanValues,
                    inputs = cleanInputs,
                    blocksOutput = blocksOut,
                    doneBlocks = done,
                )
            }

            return UnifiedSession(
                activePack = active,
                easyMode = easy,
                packStates = mergedStates,
            )
        }
    }
}
