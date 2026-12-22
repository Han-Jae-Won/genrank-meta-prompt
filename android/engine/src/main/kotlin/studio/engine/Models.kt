package studio.engine

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull

@Serializable
data class SelectOption(val value: String, val label: String, val prompt: String)

@Serializable
data class VariableSpec(
    val id: String,
    val label: String,
    val type: String,
    val default: JsonPrimitive = JsonPrimitive(""),
    val options: List<SelectOption> = emptyList(),
    val min: Int? = null,
    val max: Int? = null,
    val multiline: Boolean = false,
    @SerialName("empty_prompt") val emptyPrompt: String = "",
) {
    val defaultText: String get() = default.contentOrNull ?: ""
}

@Serializable
data class StepInputSpec(
    val id: String,
    val label: String,
    val optional: Boolean = false,
    @SerialName("empty_prompt") val emptyPrompt: String? = null,
)

@Serializable
data class StepSpec(
    val id: String,
    val title: String,
    val badge: String = "",
    val target: String = "ai",
    val file: String,
    val description: String,
    val order: Int = -1,
    val inputs: List<StepInputSpec> = emptyList(),
)

@Serializable
data class Manifest(
    val version: Int = 1,
    val name: String,
    val variables: List<VariableSpec>,
    val oneshot: StepSpec,
    val master: StepSpec,
    val steps: List<StepSpec>,
) {
    val allSteps: List<StepSpec>
        get() = listOf(oneshot, master) + steps.sortedBy { it.order }

    fun defaultValues(): Map<String, String> = variables.associate { it.id to it.defaultText }
}

@Serializable
data class PackPreset(
    val id: String,
    val label: String,
    val desc: String,
    val values: Map<String, String> = emptyMap(),
)

@Serializable
data class PackMeta(
    val id: String,
    val name: String,
    val shortName: String,
    val icon: String,
    val tagline: String,
    val pasteGuide: String,
    val easyVariables: List<String> = emptyList(),
    val splitterLabel: String = "항목 분할 도우미",
    val presets: List<PackPreset> = emptyList(),
)

@Serializable
data class PacksCatalog(
    val version: Int = 1,
    @SerialName("default_pack") val defaultPack: String = "brand_campaign",
    val packs: List<PackMeta>,
)

@Serializable
data class ToolPlaybook(
    val name: String,
    val badge: String,
    val steps: List<String> = emptyList(),
)

@Serializable
data class HelpFaqItem(
    val id: String,
    val title: String,
    val keywords: List<String> = emptyList(),
    val answer: String,
)

@Serializable
data class HelpKnowledgeBase(
    val version: Int = 1,
    @SerialName("quick_questions") val quickQuestions: List<String> = emptyList(),
    @SerialName("tool_playbooks") val toolPlaybooks: Map<String, ToolPlaybook> = emptyMap(),
    val faq: List<HelpFaqItem> = emptyList(),
)
