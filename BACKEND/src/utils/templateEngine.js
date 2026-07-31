const fs = require('fs');
const path = require('path');

class TemplateEngine {
  constructor() {
    this.templatesDir = path.join(__dirname, '../templates/email');
    this.cache = {};
  }

  // Load template file
  loadTemplate(templateName) {
    try {
      if (this.cache[templateName]) {
        return this.cache[templateName];
      }

      const templatePath = path.join(this.templatesDir, `${templateName}.html`);
      const template = fs.readFileSync(templatePath, 'utf-8');
      
      this.cache[templateName] = template;
      return template;
    } catch (error) {
      console.error(`Error loading template ${templateName}:`, error);
      throw new Error(`Template not found: ${templateName}`);
    }
  }

  // Replace variables in template
  render(template, variables) {
    let html = template;

    Object.keys(variables).forEach((key) => {
      const placeholder = `{{${key}}}`;
      const regex = new RegExp(placeholder, 'g');
      html = html.replace(regex, variables[key] || '');
    });

    return html;
  }

  // Render template file with variables
  renderTemplate(templateName, variables) {
    const template = this.loadTemplate(templateName);
    return this.render(template, variables);
  }

  // Clear cache
  clearCache() {
    this.cache = {};
  }

  // Clear specific template from cache
  clearTemplateCache(templateName) {
    delete this.cache[templateName];
  }
}

module.exports = new TemplateEngine();
