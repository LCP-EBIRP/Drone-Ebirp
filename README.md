[🇬🇧 English](README.en.md) | [🇵🇹 Português](README.md)

# AERO-LAB

O laboratório de drones do AERO-SIM: a mesma aplicação, agora como **app desktop offline** — para treino manual e para aprender programação com Python, incluindo o envio de código a um **drone real**.

**Versão atual: 0.2.0**

**Novidades 0.2.0 — voo real fiável e missões à escala de sala**

- Ligação ao Tello real reconstruída: comandos a partir da porta 8889 (a que o drone responde), telemetria na porta 8890, sessão limpa em cada execução, sem reenvio de comandos de voo e resincronização após tempos limite. O drone real levantou voo e aterrou em voos consecutivos, sem reiniciar a app.
- **Teto de sala configurável**: o diálogo do modo Drone real pede a altura máxima (250 cm por omissão) e bloqueia subidas acima dela antes de chegar ao drone; take-off bloqueado com bateria abaixo de 20 %.
- **Missões Python redesenhadas à escala de sala**: alturas de 150–250 cm e percursos entre 6 e 16 m, com lições, dicas, quizzes e documentação do professor atualizados.
- `tello.end()` fecha a sessão de forma limpa (aterra se necessário) e permite correr um script novo de imediato.
- Níveis de voo livre marcados como "só simulação" no seletor.

⬇️ **Descarregar (Linux, Windows e macOS):** [Releases](https://github.com/franc-pedro/Aero-Sim/releases)
🔗 **Versão web de demonstração (AERO-SIM):** https://franc-pedro.github.io/Aero-Sim/

## O que inclui

- Tudo o que o AERO-SIM web oferece: modo Manual com teclado, gamepad e controlos de toque; arena de testes métrica; três câmaras (perseguição, orbital e FPV); HUD de telemetria estilo FPV; temas **Claro** e **Escuro**.
- **App desktop offline**: executáveis para **Linux (AppImage)**, **Windows (EXE)** e **macOS (DMG)** — sem backend, sem CDNs, sem ligação à internet.
- **Envio de código ao drone real**: no Python Lab, o botão **Drone real** envia o código dos alunos a um **DJI Tello** por Wi-Fi, com confirmação antes de cada execução, aterragem automática no Stop e **espelho de telemetria em tempo real** (o drone 3D no ecrã segue a telemetria do drone físico).
- **Drone de teste sem hardware**: com `AERO_LAB_MOCK_DRONE=1`, o modo de drone real funciona com um drone sintético — ideal para demonstrações e preparação de aulas.
- **9 missões Python** com lições, quizzes, dicas progressivas e progresso local, executadas no Pyodide (Python 100 % local).
- Interface em **English** e **Português (PT)**.

## Requisitos

- Linux, Windows 10+ ou macOS. Nada mais: o executável inclui tudo (runtime, Python e os assets do simulador).
- Para o drone real: um DJI Tello e a ligação do computador à Wi-Fi do drone.

## Instalação

Descarregue o executável para o seu sistema nas [Releases](https://github.com/franc-pedro/Aero-Sim/releases):

| Sistema | Ficheiro |
|---|---|
| Linux | `AERO-LAB-x.y.z.AppImage` |
| Windows | `AERO-LAB Setup x.y.z.exe` |
| macOS | `AERO-LAB-x.y.z.dmg` |

O instalador não é assinado: no Windows, o SmartScreen pode pedir "Mais informações" → "Executar de qualquer forma"; no macOS, use o clique direito → "Abrir" no primeiro arranque.

## Desenvolvimento local

Requer Node.js `^20.19.0` ou `>=22.12.0`.

```bash
npm install
npm run dev           # web (browser)
npm run dev:desktop   # desktop (Electron, inclui o build)
npm run build
npm run check:i18n
npm run dist:linux    # AppImage
npm run dist:win      # EXE (Windows)
```

O build de produção é gerado em `dist/` e inclui o Pyodide localmente. Para testar o modo de drone real sem hardware, arranque com `AERO_LAB_MOCK_DRONE=1` (Linux/macOS) ou `$env:AERO_LAB_MOCK_DRONE='1'` (Windows PowerShell).

## Documentação

O guia pedagógico e as soluções das missões estão em [`docs/python-lab.md`](docs/python-lab.md).

## Notas de Desenvolvimento

Este projeto está **em fase de desenvolvimento** (ainda não é uma versão final) e está sujeito a mudanças contínuas. O vosso feedback é não apenas bem-vindo, mas essencial. Agradecemos o vosso contributo.

Durante sua construção, ferramentas de Inteligência Artificial foram utilizadas para auxiliar na geração de código, escrita de testes e elaboração de parte da documentação, com tudo sendo devidamente revisto e validado manualmente.


## Licença

O código do AERO-LAB é distribuído sob a **licença MIT** [`LICENSE`](LICENSE).

As bibliotecas de terceiros mantêm as respetivas licenças; [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
