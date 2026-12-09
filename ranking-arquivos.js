(function () {
    'use strict';

    function elemento(tag, texto, classe) {
        const item = document.createElement(tag);
        if (texto !== undefined) item.textContent = texto;
        if (classe) item.className = classe;
        return item;
    }

    function estado(destino, mensagem, tentarNovamente) {
        const texto = elemento('p', mensagem, 'ranking-arquivo-informacao');
        texto.setAttribute('role', 'status');
        destino.replaceChildren(texto);
        if (!tentarNovamente) return;
        const botao = elemento('button', 'Tentar novamente', 'ranking-arquivo-repetir');
        botao.type = 'button';
        botao.addEventListener('click', tentarNovamente, { once: true });
        destino.append(botao);
    }

    function exibirTabela(destino, ano, alunos) {
        if (!alunos.length) {
            estado(destino, 'Nenhum aluno consta na classificação arquivada desta temporada.');
            return;
        }

        const area = elemento('div', undefined, 'ranking-arquivo-scroll');
        area.tabIndex = 0;
        area.setAttribute('role', 'region');
        area.setAttribute('aria-label', `Classificação arquivada de ${ano}`);
        const tabela = elemento('table', undefined, 'ranking-arquivo-tabela');
        tabela.setAttribute('aria-label', `Ranking da temporada ${ano}`);
        const cabecalho = tabela.createTHead().insertRow();
        for (const rotulo of ['Posição', 'Aluno', 'Presenças', 'Badges', 'Pontos']) {
            const coluna = elemento('th', rotulo);
            coluna.scope = 'col';
            cabecalho.append(coluna);
        }
        const corpo = tabela.createTBody();
        for (const aluno of alunos) {
            const linha = corpo.insertRow();
            const valores = [
                `${aluno.posicao}º`, aluno.nome, aluno.presencas, aluno.badges, aluno.pontos
            ];
            valores.forEach((valor, indice) => {
                const celula = linha.insertCell();
                if (indice === 4) celula.append(elemento('strong', valor));
                else celula.textContent = valor;
            });
        }
        area.append(tabela);
        destino.replaceChildren(area);
    }

    window.inicializarTemporadasArquivadas = function (painel, lista) {
        const classificacoes = new Map();
        let consultaAtual = 0;

        function montarTemporada(arquivo) {
            const ano = Number(arquivo.ano);
            const secao = elemento('details', undefined, 'ranking-arquivo-temporada');
            const titulo = elemento('summary', `Temporada ${ano}`);
            const alunos = Number(arquivo.total_alunos) || 0;
            titulo.append(elemento('small', ` · ${alunos} ${alunos === 1 ? 'aluno' : 'alunos'}`));
            const destino = elemento('div');
            secao.append(titulo);

            if (arquivo.arquivado_por) {
                const data = new Date(arquivo.arquivado_em);
                const rotulo = Number.isNaN(data.getTime()) ? '' : ` em ${data.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`;
                secao.append(elemento('p', `Arquivado${rotulo} por ${arquivo.arquivado_por}.`, 'ranking-arquivo-informacao'));
            }
            secao.append(destino);

            let carregando = false;
            let carregado = false;
            async function carregarClassificacao() {
                if (carregando || carregado) return;
                carregando = true;
                estado(destino, 'Carregando classificação...');
                const consulta = consultaAtual;
                try {
                    if (!classificacoes.has(ano)) {
                        const resposta = await apiFetch(`/api/ranking/arquivos/${ano}`);
                        if (!Array.isArray(resposta.ranking)) throw new Error('Classificação indisponível.');
                        if (consulta !== consultaAtual) return;
                        classificacoes.set(ano, resposta.ranking);
                    }
                    exibirTabela(destino, ano, classificacoes.get(ano));
                    carregado = true;
                } catch (error) {
                    estado(destino, error.message || 'Não foi possível carregar esta temporada.', carregarClassificacao);
                } finally {
                    carregando = false;
                }
            }
            secao.addEventListener('toggle', () => {
                if (secao.open) carregarClassificacao();
            });
            return secao;
        }

        async function atualizar() {
            classificacoes.clear();
            if (!painel.open) return;
            const consulta = ++consultaAtual;
            estado(lista, 'Carregando temporadas...');
            try {
                const resposta = await apiFetch('/api/ranking/arquivos');
                if (consulta !== consultaAtual) return;
                if (!Array.isArray(resposta.arquivos)) throw new Error('Histórico indisponível.');
                const arquivos = resposta.arquivos.filter(arquivo => Number.isInteger(Number(arquivo.ano)));
                if (arquivos.length) lista.replaceChildren(...arquivos.map(montarTemporada));
                else estado(lista, 'Nenhuma temporada foi arquivada até o momento.');
            } catch (error) {
                if (consulta !== consultaAtual) return;
                estado(lista, error.message || 'Não foi possível carregar as temporadas.', atualizar);
            }
        }

        painel.addEventListener('toggle', () => {
            if (painel.open) atualizar();
        });

        return { atualizar };
    };
})();
