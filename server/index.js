const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 5000;

const recipesPath = path.join(__dirname, 'recipes.json');
const usersFilePath = path.join(__dirname, 'users.json');
const usersPath = path.join(__dirname, 'users.json');

app.use(cors());
app.use(express.json());

// --- HELPER FUNCTIONS --- //
const readJSON = (filePath) => {
  if (!fs.existsSync(filePath)) return [];
  const data = fs.readFileSync(filePath);
  return JSON.parse(data);
};

const writeJSON = (filePath, data) => {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
};

// --- RECIPES --- //

// GET all recipes
app.get('/api/recipes', (req, res) => {
  const recipes = readJSON(recipesPath);
  const sorted = recipes.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(sorted);
});

// GET single recipe
app.get('/api/recipes/:id', (req, res) => {
  const recipes = readJSON(recipesPath);
  const recipe = recipes.find(r => r.id === parseInt(req.params.id));
  if (recipe) {
    res.json(recipe);
  } else {
    res.status(404).json({ error: 'Рецепт не знайдено' });
  }
});

// POST new recipe (потрібен автор!)
const containsInvalidChars = (str) => /[{}\[\]'<>\\]/.test(str);

app.post('/api/recipes', (req, res) => {
  const { title, ingredients, instructions, author } = req.body;

  if (!title || !ingredients || !instructions || !author) {
    return res.status(400).json({ error: 'Всі поля обовʼязкові (включаючи автора)' });
  }

  const fields = [title, instructions, author, ...ingredients];
  if (fields.some(field => containsInvalidChars(field))) {
    return res.status(400).json({ error: 'Поля містять недопустимі символи: { } [ ]  \' < > \ ' });
  }

  const recipes = readJSON(recipesPath);
  const newRecipe = {
    id: recipes.length ? recipes[recipes.length - 1].id + 1 : 1,
    title,
    ingredients,
    instructions,
    author,
    createdAt: new Date().toISOString()
  };
  recipes.push(newRecipe);
  writeJSON(recipesPath, recipes);
  res.status(201).json(newRecipe);
});

// GET /api/ingredients
app.get('/api/ingredients', (req, res) => {
  const recipes = readJSON(recipesPath);
  const allIngredients = recipes.flatMap(r => r.ingredients.map(i => i.toLowerCase()));
  const unique = [...new Set(allIngredients)].sort();
  res.json(unique);
});


// --- SEARCH RECIPES (by title and/or ingredients) --- //
// Оновлений обробник пошуку рецептів
app.get('/api/recipes/search', (req, res) => {
  const { title = '', ingredients } = req.query;
  const recipes = readJSON(recipesPath);

  const titleLower = title.toLowerCase();

  // Коректна обробка інгредієнтів (масив або рядок)
  let selectedIngredients = [];
  if (ingredients) {
    selectedIngredients = Array.isArray(ingredients)
      ? ingredients.map(i => i.toLowerCase())
      : [ingredients.toLowerCase()];
  }

  const filtered = recipes.filter(recipe => {
    const matchesTitle = recipe.title.toLowerCase().includes(titleLower);
    const recipeIngredients = recipe.ingredients.map(i => i.toLowerCase());
    
    // Перевіряємо, чи всі вибрані інгредієнти присутні
    const matchesIngredients = selectedIngredients.length === 0
      ? true
      : selectedIngredients.every(ing => recipeIngredients.includes(ing));

    return matchesTitle && matchesIngredients;
  });

  res.json(filtered);
});


// --- USERS --- //

// POST: реєстрація
app.post('/api/register', (req, res) => {
  const { nickname, password } = req.body;
  if (!nickname || !password) return res.status(400).json({ error: 'Всі поля обовʼязкові' });

  if (containsInvalidChars(nickname) || containsInvalidChars(password)) {
    return res.status(400).json({ error: 'Нікнейм або пароль містять недопустимі символи: { } [ ]  \' < > \ ' });
  }

  const users = JSON.parse(fs.readFileSync(usersFilePath, 'utf8'));
  if (users.find(u => u.nickname === nickname)) {
    return res.status(409).json({ error: 'Користувач вже існує' });
  }

  users.push({ nickname, password });
  fs.writeFileSync(usersFilePath, JSON.stringify(users, null, 2));
  res.json({ message: 'Користувача зареєстровано', nickname });
});

// POST: вхід
app.post('/api/login', (req, res) => {
  const { nickname, password } = req.body;
  const users = JSON.parse(fs.readFileSync(usersFilePath, 'utf8'));
  const user = users.find(u => u.nickname === nickname && u.password === password);
  if (!user) return res.status(401).json({ error: 'Невірний нік або пароль' });

  res.json({ message: 'Успішний вхід', nickname });
});


// --- START SERVER --- //
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Сервер запущено на http://localhost:${PORT}`);
});
