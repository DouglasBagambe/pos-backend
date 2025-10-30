export function rebuildFromFormData(formData: FormData): Record<string, any> {
  const result: Record<string, any> = {};

  for (let [key, value] of formData.entries()) {
    if (key.startsWith('services[')) {
      const match = key.match(/services\[(\d+)\]/);
      if (match) {
        const index = +match[1];
        if (!result.services) result.services = [];
        result.services[index] = JSON.parse(value as string);
      }
    } else if (['company', 'contact'].includes(key)) {
      result[key] = JSON.parse(value as string);
    } else {
      result[key] = value;
    }
  }

  return result;
}
