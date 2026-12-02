"""Processo da voz Piper: carrega o modelo uma vez e atende pedidos pelo stdin.

Cada linha de entrada é um JSON: {"id": 1, "texto": "...", "arquivo": "saida.wav", "velocidade": 1.0}
Cada linha de saída é um JSON: {"id": 1, "ok": true} ou {"id": 1, "ok": false, "erro": "..."}
A primeira linha de saída é {"pronto": true} quando o modelo terminou de carregar.
Quem inicia este processo é o voz-piper.js (servidor Node).
"""
import json
import sys
import wave

sys.stdin.reconfigure(encoding="utf-8")
sys.stdout.reconfigure(encoding="utf-8")


def responder(dados):
    sys.stdout.write(json.dumps(dados, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def main():
    if len(sys.argv) < 2:
        responder({"pronto": False, "erro": "Informe o caminho do modelo .onnx"})
        return
    try:
        from piper import PiperVoice, SynthesisConfig
        voz = PiperVoice.load(sys.argv[1])
    except Exception as e:  # pacote ou modelo ausente
        responder({"pronto": False, "erro": f"{type(e).__name__}: {e}"})
        return

    responder({"pronto": True, "taxa": voz.config.sample_rate})

    for linha in sys.stdin:
        linha = linha.strip()
        if not linha:
            continue
        pedido = {}
        try:
            pedido = json.loads(linha)
            velocidade = min(2.0, max(0.5, float(pedido.get("velocidade") or 1.0)))
            # length_scale > 1 deixa a fala mais lenta; é o inverso da velocidade
            config = SynthesisConfig(length_scale=1.0 / velocidade)
            with wave.open(pedido["arquivo"], "wb") as wav:
                voz.synthesize_wav(pedido["texto"], wav, syn_config=config)
            responder({"id": pedido.get("id"), "ok": True})
        except Exception as e:
            responder({"id": pedido.get("id"), "ok": False, "erro": f"{type(e).__name__}: {e}"})


if __name__ == "__main__":
    main()
