# 🚀 GUIA RÁPIDO - DEPLOY NO GITHUB PAGES

## Passo a Passo COMPLETO

### 1️⃣ Criar Repositório no GitHub

1. Acesse: https://github.com/new
2. Nome do repositório: `calculadora-marketplace` (ou o nome que preferir)
3. Descrição: `Calculadora profissional para precificação em marketplaces`
4. Marque: ✅ Public
5. ❌ NÃO marque "Add a README file" (já temos um)
6. Clique em **Create repository**

---

### 2️⃣ Fazer Upload dos Arquivos

**Opção A - Pelo Site do GitHub (Mais Fácil):**

1. Na página do repositório criado, clique em **uploading an existing file**
2. Arraste e solte TODOS os arquivos:
   - `index.html`
   - `style.css`
   - `script.js`
   - `README.md`
   - `.gitignore`
3. No campo de commit, escreva: `Versão inicial da calculadora`
4. Clique em **Commit changes**

**Opção B - GitHub Desktop:**

1. Baixe: https://desktop.github.com/
2. File > Clone repository > URL
3. Cole a URL do seu repositório
4. Escolha uma pasta local
5. Copie os arquivos para essa pasta
6. No GitHub Desktop: Commit to main > Push origin

**Opção C - Git Command Line:**

```bash
# Na pasta onde você baixou os arquivos, execute:

git init
git add .
git commit -m "Versão inicial da calculadora"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/calculadora-marketplace.git
git push -u origin main
```

---

### 3️⃣ Ativar GitHub Pages

1. No seu repositório, clique em **Settings** (⚙️)
2. No menu lateral esquerdo, clique em **Pages**
3. Em **Source**, selecione:
   - Branch: **main**
   - Folder: **/ (root)**
4. Clique em **Save**
5. ✅ Aguarde 1-2 minutos

---

### 4️⃣ Acessar Sua Calculadora Online

Após alguns minutos, você verá uma mensagem verde:

```
✅ Your site is live at https://SEU-USUARIO.github.io/calculadora-marketplace/
```

**Pronto!** Sua calculadora está no ar! 🎉

---

## 📱 Compartilhar

Agora você pode compartilhar o link com qualquer pessoa:

```
https://SEU-USUARIO.github.io/calculadora-marketplace/
```

Eles poderão usar a calculadora direto no navegador, sem precisar baixar nada!

---

## 🔄 Atualizar a Calculadora

Quando quiser fazer mudanças:

**Pelo GitHub:**
1. Clique no arquivo que quer editar
2. Clique no ícone de lápis (✏️)
3. Faça as alterações
4. Commit changes
5. Aguarde 1-2 minutos para atualizar

**Pelo GitHub Desktop:**
1. Edite os arquivos localmente
2. Veja as mudanças no GitHub Desktop
3. Commit e Push
4. Pronto!

---

## 🆘 Problemas Comuns

### Site não carrega
- Aguarde 2-5 minutos após ativar Pages
- Verifique se o arquivo se chama `index.html` (não `index.htm`)
- Limpe o cache do navegador (Ctrl+Shift+R)

### CSS/JS não funciona
- Verifique se os arquivos estão na mesma pasta
- Confirme os nomes: `style.css` e `script.js`
- Veja o Console do navegador (F12) para erros

### Mudanças não aparecem
- Aguarde 1-2 minutos após o commit
- Limpe o cache (Ctrl+Shift+R ou Ctrl+F5)
- Teste em aba anônima

---

## 💡 Dicas

1. **Domínio Personalizado**: Você pode usar seu próprio domínio (ex: calculadora.seusite.com)
2. **Analytics**: Adicione Google Analytics para ver quantas pessoas usam
3. **HTTPS**: GitHub Pages usa HTTPS automaticamente (seguro!)
4. **100% Grátis**: Não tem limite de acesso ou custo

---

## 📞 Suporte

Dúvidas? Verifique:
- [Documentação GitHub Pages](https://docs.github.com/pages)
- [GitHub Community](https://github.community/)

---

**Boa sorte! 🚀**
