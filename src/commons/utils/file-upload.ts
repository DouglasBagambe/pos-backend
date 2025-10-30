//Below modules are needed for file processing
import * as fs from 'fs';
import stream = require('stream');
import * as util from 'util';

//Save files in directory
export const uploadFile = async (
  field: string,
  file: any,
  filename: string,
  encoding: string,
  mimetype: string,
) => {
  const pipeline = util.promisify(stream.pipeline);
  // Create the uploads directory if it doesn't exist in the root directory of the project
  const uploadsDir = '../../uploads';
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const writeStream = fs.createWriteStream(`${uploadsDir}/${filename}`); //File path
  try {
    await pipeline(file, writeStream);
    console.log('Pipeline succeeded', { field, filename, encoding, mimetype });
  } catch (err) {
    console.error('Pipeline failed', err);
  }
};
