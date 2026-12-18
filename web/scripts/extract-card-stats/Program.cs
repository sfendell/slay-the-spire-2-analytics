using System.Text.Json;
using MegaCrit.Sts2.Core.Models;

var outPath = args.Length > 0 ? args[0] : null;

ModelDb.Init(AbstractModelSubtypes.All.ToArray());

var output = new Dictionary<string, object>(StringComparer.Ordinal);
foreach (var card in ModelDb.All.OfType<CardModel>().OrderBy(c => c.GetType().Name))
{
    if (card.GetType().Namespace?.Contains(".Mocks.") == true)
    {
        continue;
    }

    try
    {
        var key = ModelDb.GetEntry(card.GetType());

        var varsBase = card.DynamicVars.Keys.Order(StringComparer.Ordinal)
            .ToDictionary(k => k, k => card.DynamicVars[k].BaseValue);

        Dictionary<string, decimal> varsUp;
        try
        {
            var upgraded = card.ToMutable();
            upgraded.UpgradeInternal(silent: true);
            varsUp = upgraded.DynamicVars.Keys.Order(StringComparer.Ordinal)
                .ToDictionary(k => k, k => upgraded.DynamicVars[k].BaseValue);
        }
        catch
        {
            varsUp = varsBase;
        }

        output[key.ToUpperInvariant().Replace("-", "_")] = new
        {
            id = $"CARD.{key.ToUpperInvariant().Replace("-", "_")}",
            energy = card.EnergyCost.Canonical,
            starCost = card.CanonicalStarCost >= 0 ? (int?)card.CanonicalStarCost : null,
            vars = varsBase,
            varsUpgraded = varsUp,
        };
    }
    catch (Exception ex)
    {
        Console.Error.WriteLine($"SKIP {card.GetType().Name}: {ex.GetType().Name}: {ex.Message}");
    }
}

var json = JsonSerializer.Serialize(output, new JsonSerializerOptions { WriteIndented = true });
if (outPath != null)
{
    File.WriteAllText(outPath, json);
}
else
{
    Console.WriteLine(json);
}