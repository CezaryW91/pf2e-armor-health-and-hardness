/**
 * PF2e Armor Health and Hardness Automation
 * Author: ecspectacularis
 */

// --- Initialization & Settings ---

Hooks.once("init", () => {
    // Register the "Hide Welcome" setting so it persists per GM
    game.settings.register("pf2e-armor-health-and-hardness", "hideWelcome", {
        name: "Hide Welcome Message",
        scope: "client",
        config: false,
        type: Boolean,
        default: false
    });
});

Hooks.once("ready", () => {
    const hideMsg = game.settings.get("pf2e-armor-health-and-hardness", "hideWelcome");

    if (game.user.isGM && !hideMsg) {
        ChatMessage.create({
            user: game.user.id,
            whisper: [game.user.id],
            content: `
                <div class="pf2e chat-card">
                    <header class="card-header">
                        <i class="fas fa-shield-alt"></i>
                        <h3>PF2e Armor Hardness and Health Automation</h3>
                    </header>
                    <div style="font-size: 0.9em; padding: 5px;">
                        <p>Thank you for installing <b>Armor Hardness and Health Automation</b>. Damage link is now active.</p>
                        <p><b>Next Steps:</b></p>
                        <ol>
                            <li>Open the <b>Compendium</b> tab.</li>
                            <li>Find <b>Armor Automation Macros</b>.</li>
                            <li>Import the <b>Batch Scrubber</b> to setup your player's armor stats.</li>
                            <li>Use the <b>Armor Command Center</b> macro for status, repairs and manual damage.</li>
                        </ol>
                        <p><i>May Gorum's iron blood protect your steel.</i></p>
                        <hr>
                        <button id="hide-armor-welcome" style="cursor:pointer; width:100%; height: 28px; line-height: 14px;">Do not show again</button>
                    </div>
                </div>`
        });

        // Listen for the "Do not show again" button click
        $(document).on('click', '#hide-armor-welcome', (event) => {
            game.settings.set("pf2e-armor-health-and-hardness", "hideWelcome", true);
            ui.notifications.info("Armor Welcome message disabled.");
            const messageId = $(event.currentTarget).closest('.chat-message').data('messageId');
            game.messages.get(messageId)?.delete();
        });
    }
});

// --- Core Automation Logic ---

Hooks.on("preUpdateActor", async (actor, update, options, userId) => {
    if (game.user.id !== userId) return;
    if (options.armorDamageProcessed) return;

    const newHP = getProperty(update, "system.attributes.hp.value");
    const oldHP = actor.system.attributes.hp.value;
    
    if (newHP === undefined || newHP >= oldHP) return;

    const armor = actor.itemTypes.armor.find(a => a.system.equipped.carryType === "worn");
    if (!armor || armor.system.hp.value <= 0) return;

    const hardness = armor.system.hardness || 0;
    const rawDamage = oldHP - newHP;
    const reducedDamage = Math.max(0, rawDamage - hardness);
    const armorDmg = reducedDamage;

    if (reducedDamage > 0) {
        update.system.attributes.hp.value = oldHP - reducedDamage;
        options.armorDamageProcessed = true;

        const currentArmorHP = armor.system.hp.value;
        const finalArmorHP = Math.max(0, currentArmorHP - armorDmg);
        
        setTimeout(() => {
            armor.update({ "system.hp.value": finalArmorHP }, { armorDamageProcessed: true });
        }, 100);

        let statusMsg = finalArmorHP <= armor.system.hp.brokenThreshold ? '<b style="color:#ffbb33">BROKEN</b>' : '<b style="color:#00C851">Functional</b>';
        if (finalArmorHP === 0) statusMsg = '<b style="color:#ff4444">DESTROYED</b>';

        ChatMessage.create({
            speaker: ChatMessage.getSpeaker({actor}),
            content: `
                <div class="pf2e chat-card">
                    <header class="card-header"><i class="fas fa-shield-alt"></i> <b>Armor Integrity Check</b></header>
                    <div style="font-size: 0.85em; padding: 5px;">
                        <b>Incoming:</b> ${rawDamage} Damage | <b>Soak:</b> -${hardness}<br>
                        <hr>
                        <b>Player & Armor each take:</b> ${reducedDamage}<br>
                        <b>Armor Status:</b> ${statusMsg} (${finalArmorHP}/${armor.system.hp.max})
                    </div>
                </div>`
        });
    }
});